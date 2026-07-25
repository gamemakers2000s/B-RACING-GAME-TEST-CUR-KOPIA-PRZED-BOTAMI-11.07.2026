import struct
import json
import shutil
from pathlib import Path


def read_glb(path):
	data = Path(path).read_bytes()
	assert data[:4] == b"glTF"
	json_len = struct.unpack_from("<I", data, 12)[0]
	assert data[16:20] == b"JSON"
	j = json.loads(data[20 : 20 + json_len])
	rest = data[20 + json_len :]
	assert rest[4:8] == b"BIN\x00", rest[4:8]
	bin_len = struct.unpack_from("<I", rest, 0)[0]
	bin_data = rest[8 : 8 + bin_len]
	return j, bin_data


def write_glb(path, j, bin_data):
	json_bytes = json.dumps(j, separators=(",", ":")).encode("utf-8")
	json_bytes += b" " * ((4 - (len(json_bytes) % 4)) % 4)
	bin_pad = bin_data + (b"\x00" * ((4 - (len(bin_data) % 4)) % 4))
	chunks = struct.pack("<I", len(json_bytes)) + b"JSON" + json_bytes
	chunks += struct.pack("<I", len(bin_pad)) + b"BIN\x00" + bin_pad
	out = b"glTF" + struct.pack("<II", 2, 12 + len(chunks)) + chunks
	Path(path).write_bytes(out)
	return len(out)


def ensure_uri(path):
	path = Path(path)
	before = path.stat().st_size
	j, bin_data = read_glb(path)
	bin_before = len(bin_data)
	imgs = j.get("images") or []
	if not imgs:
		j["images"] = [{"name": "colormap", "uri": "Textures/colormap.png"}]
		if not j.get("samplers"):
			j["samplers"] = [{}]
		if not j.get("textures"):
			j["textures"] = [{"sampler": 0, "source": 0}]
		else:
			for t in j["textures"]:
				t["source"] = 0
		for m in j.get("materials") or []:
			pbr = m.setdefault("pbrMetallicRoughness", {})
			if "baseColorTexture" not in pbr:
				pbr["baseColorTexture"] = {"index": 0}
	else:
		for im in imgs:
			im["name"] = "colormap"
			im["uri"] = "Textures/colormap.png"
			im.pop("bufferView", None)
			im.pop("mimeType", None)
	after = write_glb(path, j, bin_data)
	j2, bin2 = read_glb(path)
	imgs2 = j2.get("images")
	print(f"{path.name}: {before} -> {after}, bin {bin_before} -> {len(bin2)}, images={imgs2}")
	assert abs(len(bin2) - bin_before) <= 3


def main():
	base = Path(
		r"C:\Users\Norbert\Downloads\B RACING GAME TEST - CUR - KOPIA PRZED BOTAMI - 11.07.2026\RACING GAME TEST - CUR\public\models"
	)
	dist = Path(
		r"C:\Users\Norbert\Downloads\B RACING GAME TEST - CUR - KOPIA PRZED BOTAMI - 11.07.2026\RACING GAME TEST - CUR\dist\standalone\models"
	)
	for name in ["decoration-forest-trees-alt.glb", "decoration-forest.glb"]:
		ensure_uri(base / name)
		if dist.exists():
			shutil.copy2(base / name, dist / name)
	print("ok")


if __name__ == "__main__":
	main()
