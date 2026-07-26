/**
 * Geometry stats helpers for debug perf overlay (per-model tris/verts).
 */

/**
 * Stamp `userData.modelId` on root and every Mesh / InstancedMesh under it.
 *
 * @param {import('three').Object3D | null | undefined} root
 * @param {string} modelId
 */
export function stampModelId( root, modelId ) {
	if ( ! root || ! modelId ) return;
	root.userData.modelId = modelId;
	root.traverse( ( child ) => {
		if ( child.isMesh || child.isInstancedMesh ) {
			child.userData.modelId = modelId;
		}
	} );
}

/**
 * @param {import('three').BufferGeometry | null | undefined} geometry
 * @returns {{ tris: number, verts: number }}
 */
export function geometryCounts( geometry ) {
	if ( ! geometry ) return { tris: 0, verts: 0 };
	const position = geometry.getAttribute( 'position' );
	const verts = position?.count ?? 0;
	const index = geometry.getIndex();
	const tris = index ? ( index.count / 3 ) : ( verts / 3 );
	return {
		tris: Math.max( 0, Math.round( tris ) ),
		verts: Math.max( 0, verts | 0 ),
	};
}

/**
 * @param {import('three').Mesh | import('three').InstancedMesh} mesh
 * @returns {{ tris: number, verts: number }}
 */
export function meshContribution( mesh ) {
	if ( ! mesh || ! isVisibleInHierarchy( mesh ) ) return { tris: 0, verts: 0 };
	const base = geometryCounts( mesh.geometry );
	const instances = mesh.isInstancedMesh ? Math.max( 0, mesh.count | 0 ) : 1;
	return {
		tris: base.tris * instances,
		verts: base.verts * instances,
	};
}

/**
 * Aggregate authored/scene geometry cost by `userData.modelId`.
 * Objects without an id go into `other`. Sorted by tris descending.
 *
 * @param {import('three').Object3D | null | undefined} scene
 * @returns {{ id: string, tris: number, verts: number }[]}
 */
export function collectModelBreakdown( scene ) {
	/** @type {Map<string, { id: string, tris: number, verts: number }>} */
	const byId = new Map();

	if ( ! scene ) return [];

	scene.traverse( ( object ) => {
		if ( ! object.isMesh && ! object.isInstancedMesh ) return;
		const { tris, verts } = meshContribution( /** @type {import('three').Mesh} */ ( object ) );
		if ( tris === 0 && verts === 0 ) return;

		const id = resolveModelId( object );
		const entry = byId.get( id );
		if ( entry ) {
			entry.tris += tris;
			entry.verts += verts;
		} else {
			byId.set( id, { id, tris, verts } );
		}
	} );

	return [ ...byId.values() ].sort( ( a, b ) => b.tris - a.tris || a.id.localeCompare( b.id ) );
}

/**
 * @param {import('three').Object3D} object
 */
function resolveModelId( object ) {
	let current = object;
	while ( current ) {
		const id = current.userData?.modelId;
		if ( typeof id === 'string' && id.length > 0 ) return id;
		current = current.parent;
	}
	return 'other';
}

/**
 * @param {import('three').Object3D} object
 */
function isVisibleInHierarchy( object ) {
	let current = object;
	while ( current ) {
		if ( current.visible === false ) return false;
		current = current.parent;
	}
	return true;
}
