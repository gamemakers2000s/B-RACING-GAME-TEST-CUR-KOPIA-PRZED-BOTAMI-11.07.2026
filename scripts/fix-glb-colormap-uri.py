"""Rewrite GLB materials to use external Textures/colormap.png with valid BIN magic."""
from __future__ import annotations

import json
import struct
import sys
from pathlib import Path


def fix_glb( path: Path ) -> None:
	raw = path.read_bytes()
	magic, _version, _length = struct.unpack_from( '<4sII', raw, 0 )
	assert magic == b'glTF', path

	json_len, json_type = struct.unpack_from( '<I4s', raw, 12 )
	assert json_type == b'JSON', path
	json_start = 20
	gltf = json.loads( raw[ json_start:json_start + json_len ] )

	bin_off = json_start + json_len
	bin_off += ( 4 - ( bin_off % 4 ) ) % 4
	bin_len, _bin_type = struct.unpack_from( '<I4s', raw, bin_off )
	bindata = raw[ bin_off + 8:bin_off + 8 + bin_len ]

	gltf[ 'samplers' ] = [ {
		'magFilter': 9728,
		'minFilter': 9728,
		'wrapS': 10497,
		'wrapT': 10497,
	} ]
	gltf[ 'images' ] = [ { 'name': 'colormap', 'uri': 'Textures/colormap.png' } ]
	gltf[ 'textures' ] = [ { 'sampler': 0, 'source': 0, 'name': 'colormap' } ]

	for material in gltf.get( 'materials', [] ):
		pbr = material.setdefault( 'pbrMetallicRoughness', {} )
		pbr[ 'baseColorTexture' ] = { 'index': 0 }
		pbr.pop( 'baseColorFactor', None )
		pbr[ 'metallicFactor' ] = 0.0
		material[ 'name' ] = 'colormap'
		material[ 'doubleSided' ] = True

	json_bytes = json.dumps( gltf, separators=( ',', ':' ) ).encode( 'utf-8' )
	while len( json_bytes ) % 4:
		json_bytes += b' '

	bin_chunk = bytearray( bindata )
	while len( bin_chunk ) % 4:
		bin_chunk.append( 0 )

	total = 12 + 8 + len( json_bytes ) + 8 + len( bin_chunk )
	out = bytearray()
	out += struct.pack( '<4sII', b'glTF', 2, total )
	out += struct.pack( '<I4s', len( json_bytes ), b'JSON' )
	out += json_bytes
	out += struct.pack( '<I4s', len( bin_chunk ), b'BIN\x00' )
	out += bin_chunk
	path.write_bytes( out )

	raw2 = path.read_bytes()
	cl, _ = struct.unpack_from( '<I4s', raw2, 12 )
	off = 20 + cl
	off += ( 4 - ( off % 4 ) ) % 4
	bt = struct.unpack_from( '<4s', raw2, off + 4 )[ 0 ]
	j2 = json.loads( raw2[ 20:20 + cl ] )
	print( f'{path.name}: bin={bt!r} images={j2.get( "images" )} mats={len( j2.get( "materials", [] ) )} size={len( raw2 )}' )
	if bt != b'BIN\x00':
		raise SystemExit( f'Bad BIN magic in {path}' )
	if not j2.get( 'images' ):
		raise SystemExit( f'Missing images in {path}' )


def main() -> None:
	base = Path( __file__ ).resolve().parents[ 1 ] / 'public' / 'models'
	names = sys.argv[ 1: ] or [
		'decoration-forest-ground.glb',
		'decoration-forest-trees-classic.glb',
		'decoration-forest-trees-alt.glb',
		'decoration-forest-trees-classic-lod.glb',
		'decoration-forest-trees-alt-lod.glb',
		'tree-alt.glb',
	]
	for name in names:
		fix_glb( base / name )


if __name__ == '__main__':
	main()
