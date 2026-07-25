"""Rebuild Forest Alt pieces as a bare classic mesh plus separate tree-alt children.

Tree positions are discovered from each classic GLB. The script removes complete
classic tree geometry, preserves the barrier UV band, exports separate tree
children, forces the shared external colormap URI, validates the GLB structure,
and renders full/bare QA images.
"""

import json
import math
import os
import runpy
import shutil
import struct
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector


BASE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MODELS = os.path.join(BASE, "public", "models")
DIST = os.path.join(BASE, "dist", "standalone", "models")
OUT = os.path.join(BASE, "docs", "vehicle-refs", "track-qa")
FIX_GLB = runpy.run_path(os.path.join(BASE, "scripts", "fix-glb-colormap-uri.py"))[
    "fix_glb"
]

ASSETS = [
    {
        "source": "track-corner.glb",
        "output": "track-corner-alt.glb",
        "root": "track-corner-alt",
        "bare": "track-corner-bare",
        "expected_trees": 3,
        "require_barrier": True,
    },
    {
        "source": "track-tents.glb",
        "output": "track-tents-alt.glb",
        "root": "track-tents-alt",
        "bare": "track-tents-bare",
        "expected_trees": 1,
        "require_barrier": True,
    },
    {
        "source": "decoration-tents.glb",
        "output": "decoration-tents-alt.glb",
        "root": "decoration-tents-alt",
        "bare": "decoration-tents-bare",
        "expected_trees": 1,
        "require_barrier": True,
    },
    {
        "source": "decoration-empty.glb",
        "output": "decoration-empty-alt.glb",
        "root": "decoration-empty-alt",
        "bare": "decoration-empty-bare",
        "expected_trees": 3,
        "require_barrier": False,
    },
    {
        "source": "decoration-forest-trees-classic.glb",
        "output": "decoration-forest-trees-alt.glb",
        "root": "decoration-forest-trees-alt",
        "bare": None,
        "expected_trees": 7,
        "require_barrier": False,
        "tree_only": True,
    },
]

EXPECTED_CENTERS = {
    "track-corner.glb": [
        (4.283983231, 0.833737373),
        (2.664622068, 3.072389841),
        (1.452921987, 3.975535154),
    ],
    "track-tents.glb": [(-2.949279547, -3.677917004)],
    "decoration-tents.glb": [(-2.949279547, -3.677917004)],
    "decoration-empty.glb": [
        (-2.519033909, -2.790769458),
        (-4.245694160, -1.326617479),
        (1.563270211, 2.366668224),
    ],
    "decoration-forest-trees-classic.glb": [
        (-3.463810921, -3.631651163),
        (-3.443802118, 3.140765429),
        (0.730951905, -1.187671542),
        (0.854432404, -2.787015319),
        (1.433055878, 2.711022615),
        (3.226218462, -3.051462650),
        (3.574761629, 3.838872671),
    ],
}

FOLIAGE_U_MAX = 0.2
FOLIAGE_Z_MIN = 0.5
TRUNK_U_MIN = 0.78
TRUNK_U_MAX = 0.92
TRUNK_SEED_V_MIN = 0.08
TRUNK_SEED_V_MAX = 0.28
BARRIER_U_MIN = 0.50
BARRIER_U_MAX = 0.70

TRUNK_CLUSTER_R = 0.70
CANOPY_VALIDATE_R = 1.75
CENTER_CAP_R = 0.75
TREE_DELETE_R = 1.75
TRUNK_DELETE_R = 0.65
CENTER_MATCH_TOLERANCE = 0.01
TOP_Z_TOLERANCE = 1e-5
MIN_CANOPY_FACES = 12


def hard_clear():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)


def face_uv_avg(face, uv_layer):
    uvs = [loop[uv_layer].uv for loop in face.loops]
    return (
        sum(uv.x for uv in uvs) / len(uvs),
        sum(uv.y for uv in uvs) / len(uvs),
    )


def is_foliage_uv(u, _v):
    return u < FOLIAGE_U_MAX


def is_trunk_seed_uv(u, v):
    return (
        TRUNK_U_MIN < u < TRUNK_U_MAX
        and TRUNK_SEED_V_MIN < v < TRUNK_SEED_V_MAX
    )


def is_trunk_uv(u, _v):
    # The full U column includes trunk sides and caps. Barrier rails are ~0.594.
    return TRUNK_U_MIN < u < TRUNK_U_MAX


def is_barrier_uv(u, _v):
    return BARRIER_U_MIN < u < BARRIER_U_MAX


def near_xy(x, y, center, radius):
    return (x - center[0]) ** 2 + (y - center[1]) ** 2 <= radius**2


def cluster_xy(points, radius):
    unseen = set(range(len(points)))
    clusters = []
    while unseen:
        seed = unseen.pop()
        queue = [seed]
        cluster = [seed]
        while queue:
            current = queue.pop()
            x, y = points[current]
            neighbors = [
                index
                for index in unseen
                if (points[index][0] - x) ** 2 + (points[index][1] - y) ** 2
                <= radius**2
            ]
            for index in neighbors:
                unseen.remove(index)
                queue.append(index)
                cluster.append(index)
        clusters.append(cluster)
    return clusters


def assert_expected_centers(source_name, centers):
    expected = sorted(EXPECTED_CENTERS[source_name])
    actual = sorted(centers)
    if len(actual) != len(expected):
        raise SystemExit(
            f"{source_name}: expected {len(expected)} centers, got {len(actual)}"
        )
    for got, wanted in zip(actual, expected):
        distance = math.hypot(got[0] - wanted[0], got[1] - wanted[1])
        if distance > CENTER_MATCH_TOLERANCE:
            raise SystemExit(
                f"{source_name}: center {got} differs from reference {wanted} "
                f"by {distance:.6f}"
            )


def detect_tree_centers(obj, source_name, expected_count):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    uv_layer = bm.loops.layers.uv.active
    if uv_layer is None:
        bm.free()
        raise SystemExit(f"{source_name}: active UV layer is required")

    seed_points = []
    for face in bm.faces:
        u, v = face_uv_avg(face, uv_layer)
        if not is_trunk_seed_uv(u, v):
            continue
        center = face.calc_center_median()
        seed_points.append((center.x, center.y))

    candidates = []
    for cluster in cluster_xy(seed_points, TRUNK_CLUSTER_R):
        seed_x = sum(seed_points[index][0] for index in cluster) / len(cluster)
        seed_y = sum(seed_points[index][1] for index in cluster) / len(cluster)

        canopy_faces = []
        center_faces = []
        for face in bm.faces:
            u, v = face_uv_avg(face, uv_layer)
            center = face.calc_center_median()
            if not is_foliage_uv(u, v) or center.z <= FOLIAGE_Z_MIN:
                continue
            if near_xy(center.x, center.y, (seed_x, seed_y), CANOPY_VALIDATE_R):
                canopy_faces.append(face)
            if near_xy(center.x, center.y, (seed_x, seed_y), CENTER_CAP_R):
                center_faces.append(face)

        if len(canopy_faces) < MIN_CANOPY_FACES or not center_faces:
            continue

        top_z = max(vertex.co.z for face in center_faces for vertex in face.verts)
        top_vertices = [
            vertex.co
            for face in center_faces
            for vertex in face.verts
            if abs(vertex.co.z - top_z) <= TOP_Z_TOLERANCE
        ]
        if not top_vertices:
            bm.free()
            raise SystemExit(f"{source_name}: failed to find a canopy top cap")

        center_x = (
            min(vertex.x for vertex in top_vertices)
            + max(vertex.x for vertex in top_vertices)
        ) / 2
        center_y = (
            min(vertex.y for vertex in top_vertices)
            + max(vertex.y for vertex in top_vertices)
        ) / 2
        if not near_xy(seed_x, seed_y, (center_x, center_y), TRUNK_DELETE_R):
            bm.free()
            raise SystemExit(
                f"{source_name}: trunk seed {(seed_x, seed_y)} is too far from "
                f"canopy center {(center_x, center_y)}"
            )
        candidates.append((center_x, center_y))

    bm.free()
    centers = sorted(candidates)
    if len(centers) != expected_count:
        raise SystemExit(
            f"{source_name}: expected {expected_count} trees, detected "
            f"{len(centers)} at {centers}"
        )
    assert_expected_centers(source_name, centers)
    print(
        source_name,
        "detected-centers",
        [(round(x, 6), round(y, 6)) for x, y in centers],
    )
    return centers


def mesh_tree_stats(obj, centers):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    uv_layer = bm.loops.layers.uv.active
    if uv_layer is None:
        bm.free()
        raise SystemExit(f"{obj.name}: active UV layer is required")

    foliage = 0
    trunk = 0
    barrier = 0
    for face in bm.faces:
        center = face.calc_center_median()
        u, v = face_uv_avg(face, uv_layer)
        if is_barrier_uv(u, v):
            barrier += 1
        if (
            is_foliage_uv(u, v)
            and center.z > FOLIAGE_Z_MIN
            and any(
                near_xy(center.x, center.y, tree_center, TREE_DELETE_R)
                for tree_center in centers
            )
        ):
            foliage += 1
        if is_trunk_uv(u, v) and any(
            near_xy(center.x, center.y, tree_center, TRUNK_DELETE_R)
            for tree_center in centers
        ):
            trunk += 1
    bm.free()
    return foliage, trunk, barrier


def delete_tree_faces(obj, centers):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    uv_layer = bm.loops.layers.uv.active
    if uv_layer is None:
        bm.free()
        raise SystemExit(f"{obj.name}: active UV layer is required")

    to_delete = set()
    for face in bm.faces:
        center = face.calc_center_median()
        u, v = face_uv_avg(face, uv_layer)
        near_canopy = any(
            near_xy(center.x, center.y, tree_center, TREE_DELETE_R)
            for tree_center in centers
        )
        near_trunk = any(
            near_xy(center.x, center.y, tree_center, TRUNK_DELETE_R)
            for tree_center in centers
        )
        if (
            is_foliage_uv(u, v)
            and center.z > FOLIAGE_Z_MIN
            and near_canopy
        ):
            to_delete.add(face)
        elif is_trunk_uv(u, v) and near_trunk:
            to_delete.add(face)

    deleted = len(to_delete)
    bmesh.ops.delete(bm, geom=list(to_delete), context="FACES")
    loose_vertices = [vertex for vertex in bm.verts if not vertex.link_faces]
    if loose_vertices:
        bmesh.ops.delete(bm, geom=loose_vertices, context="VERTS")
    bm.to_mesh(obj.data)
    obj.data.update()
    bm.free()
    return deleted


def import_main_mesh(source_name):
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, source_name))
    meshes = [obj for obj in bpy.context.selected_objects if obj.type == "MESH"]
    if not meshes:
        raise SystemExit(f"{source_name}: no mesh objects imported")
    obj = max(meshes, key=lambda candidate: len(candidate.data.polygons))
    for candidate in meshes:
        if candidate != obj:
            bpy.data.objects.remove(candidate, do_unlink=True)
    obj.location = (0, 0, 0)
    return obj


def make_bare(spec):
    obj = import_main_mesh(spec["source"])
    obj.name = spec["bare"]
    centers = detect_tree_centers(
        obj, spec["source"], spec["expected_trees"]
    )

    before_foliage, before_trunk, before_barrier = mesh_tree_stats(obj, centers)
    if before_foliage == 0 or before_trunk == 0:
        raise SystemExit(
            f"{spec['source']}: detector found no removable tree geometry "
            f"(foliage={before_foliage}, trunk={before_trunk})"
        )
    if spec["require_barrier"] and before_barrier == 0:
        raise SystemExit(f"{spec['source']}: expected barrier UV faces")

    deleted = delete_tree_faces(obj, centers)
    after_foliage, after_trunk, after_barrier = mesh_tree_stats(obj, centers)
    if after_foliage != 0 or after_trunk != 0:
        raise SystemExit(
            f"{spec['source']}: residual tree faces "
            f"(foliage={after_foliage}, trunk={after_trunk})"
        )
    if after_barrier != before_barrier:
        raise SystemExit(
            f"{spec['source']}: barrier faces changed "
            f"{before_barrier} -> {after_barrier}"
        )

    print(
        spec["bare"],
        "deleted",
        deleted,
        "faces",
        len(obj.data.polygons),
        "tree-before",
        (before_foliage, before_trunk),
        "barrier",
        after_barrier,
    )
    return obj, centers


def make_tree_only(spec):
    obj = import_main_mesh(spec["source"])
    centers = detect_tree_centers(
        obj, spec["source"], spec["expected_trees"]
    )
    bpy.data.objects.remove(obj, do_unlink=True)
    return centers


def ensure_tree_src():
    existing = bpy.data.objects.get("tree-alt-src")
    if existing:
        return existing
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, "tree-alt.glb"))
    meshes = [
        obj for obj in bpy.context.selected_objects if obj.type == "MESH"
    ]
    if len(meshes) != 1:
        raise SystemExit(f"tree-alt.glb: expected 1 mesh, got {len(meshes)}")
    tree = meshes[0]
    tree.name = "tree-alt-src"
    tree.hide_set(True)
    tree.hide_render = True
    tree.hide_viewport = True
    return tree


def read_glb_json(path):
    raw = Path(path).read_bytes()
    magic, version, _length = struct.unpack_from("<4sII", raw, 0)
    if magic != b"glTF" or version != 2:
        raise SystemExit(f"{path}: invalid GLB header")
    json_length, json_type = struct.unpack_from("<I4s", raw, 12)
    if json_type != b"JSON":
        raise SystemExit(f"{path}: missing JSON chunk")
    return json.loads(raw[20 : 20 + json_length])


def validate_export(path, spec, centers):
    gltf = read_glb_json(path)
    expected_meshes = spec["expected_trees"] + (0 if spec.get("tree_only") else 1)
    actual_meshes = len(gltf.get("meshes", []))
    if actual_meshes != expected_meshes:
        raise SystemExit(
            f"{spec['output']}: expected {expected_meshes} meshes, "
            f"got {actual_meshes}"
        )

    tree_nodes = [
        node
        for node in gltf.get("nodes", [])
        if node.get("name", "").startswith(spec["root"] + "-tree-")
    ]
    if len(tree_nodes) != spec["expected_trees"]:
        raise SystemExit(
            f"{spec['output']}: expected {spec['expected_trees']} tree nodes, "
            f"got {len(tree_nodes)}"
        )
    actual_translations = []
    for node in tree_nodes:
        translation = node.get("translation", [0, 0, 0])
        if len(translation) != 3 or abs(translation[1]) > 1e-5:
            raise SystemExit(
                f"{spec['output']}: invalid tree translation {translation}"
            )
        actual_translations.append(tuple(translation))

    expected_translations = [(x, 0.0, -y) for x, y in centers]
    actual_translations.sort(key=lambda value: (value[0], value[2]))
    expected_translations.sort(key=lambda value: (value[0], value[2]))
    for actual, expected in zip(actual_translations, expected_translations):
        if any(abs(a - b) > 1e-4 for a, b in zip(actual, expected)):
            raise SystemExit(
                f"{spec['output']}: tree translation {actual} != {expected}"
            )

    images = gltf.get("images") or []
    if not images or any(
        image.get("uri") != "Textures/colormap.png" for image in images
    ):
        raise SystemExit(
            f"{spec['output']}: invalid colormap images {images}"
        )

    print(
        spec["output"],
        "validated",
        "meshes",
        actual_meshes,
        "trees",
        len(tree_nodes),
        "images",
        images,
    )


def export_group(spec, bare_obj, tree_positions):
    tree_src = ensure_tree_src()
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(0, 0, 0))
    root = bpy.context.active_object
    root.name = spec["root"]

    if bare_obj is not None:
        bare_obj.location = (0, 0, 0)
        bare_obj.parent = root
        bare_obj.matrix_parent_inverse.identity()

    for index, (position_x, position_y) in enumerate(tree_positions):
        tree = tree_src.copy()
        tree.data = tree_src.data.copy()
        tree.name = f"{spec['root']}-tree-{index}"
        bpy.context.collection.objects.link(tree)
        tree.location = (position_x, position_y, 0.0)
        tree.parent = root
        tree.matrix_parent_inverse.identity()
        tree.hide_set(False)
        tree.hide_viewport = False
        tree.hide_render = False

    bpy.ops.object.select_all(action="DESELECT")
    root.select_set(True)
    for child in root.children:
        child.hide_set(False)
        child.hide_viewport = False
        child.hide_render = False
        child.select_set(True)
    bpy.context.view_layer.objects.active = root

    path = os.path.join(MODELS, spec["output"])
    bpy.ops.export_scene.gltf(
        filepath=path,
        use_selection=True,
        export_format="GLB",
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_apply=False,
        export_yup=True,
    )

    FIX_GLB(Path(path))
    validate_export(path, spec, tree_positions)
    if os.path.isdir(DIST):
        shutil.copy2(path, os.path.join(DIST, spec["output"]))
    print(
        "exported",
        spec["output"],
        os.path.getsize(path),
        [child.name for child in root.children],
    )
    return path


def configure_qa_scene():
    bpy.ops.object.light_add(type="SUN", location=(6, -8, 14))
    sun = bpy.context.active_object
    sun.data.energy = 3.0
    sun.rotation_euler = (0.6, -0.4, -0.5)

    bpy.ops.object.light_add(type="AREA", location=(-5, -4, 10))
    area = bpy.context.active_object
    area.data.energy = 800.0
    area.data.shape = "DISK"
    area.data.size = 8.0

    bpy.ops.object.camera_add(location=(10, -12, 10))
    camera = bpy.context.active_object
    target = Vector((0, 0, 1.5))
    camera.rotation_euler = (target - camera.location).to_track_quat(
        "-Z", "Y"
    ).to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 15.5
    bpy.context.scene.camera = camera

    world = bpy.data.worlds.get("ForestAltQAWorld")
    if world is None:
        world = bpy.data.worlds.new("ForestAltQAWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (
        0.78,
        0.80,
        0.84,
        1,
    )
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.8

    try:
        bpy.context.scene.render.engine = "BLENDER_EEVEE_NEXT"
    except Exception:
        pass
    bpy.context.scene.render.resolution_x = 1000
    bpy.context.scene.render.resolution_y = 750
    bpy.context.scene.render.resolution_percentage = 100
    bpy.context.scene.render.image_settings.file_format = "PNG"
    bpy.context.scene.render.film_transparent = False


def render_asset_qa(spec):
    hard_clear()
    bpy.ops.import_scene.gltf(
        filepath=os.path.join(MODELS, spec["output"])
    )
    configure_qa_scene()
    os.makedirs(OUT, exist_ok=True)

    output_stem = os.path.splitext(spec["output"])[0]
    classic_stem = output_stem.removesuffix("-alt")
    bpy.context.scene.render.filepath = os.path.join(
        OUT, f"{output_stem}-group.png"
    )
    bpy.ops.render.render(write_still=True)

    if spec.get("tree_only"):
        print("rendered", f"{output_stem}-group.png")
        return

    for obj in list(bpy.data.objects):
        if obj.type == "MESH" and "-tree-" in obj.name:
            bpy.data.objects.remove(obj, do_unlink=True)
    bpy.context.scene.render.filepath = os.path.join(
        OUT, f"{classic_stem}-bare-only.png"
    )
    bpy.ops.render.render(write_still=True)
    print(
        "rendered",
        f"{output_stem}-group.png",
        f"{classic_stem}-bare-only.png",
    )


def main():
    for spec in ASSETS:
        hard_clear()
        if spec.get("tree_only"):
            centers = make_tree_only(spec)
            export_group(spec, None, centers)
        else:
            bare, centers = make_bare(spec)
            export_group(spec, bare, centers)

    for spec in ASSETS:
        render_asset_qa(spec)

    print("REBUILD_OK")


if __name__ == "__main__":
    main()
