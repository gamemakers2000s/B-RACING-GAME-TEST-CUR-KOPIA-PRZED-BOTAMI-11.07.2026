// Analyze the Kenney truck GLB palette: reads TEXCOORD_0 UVs per mesh from the
// GLB (JSON + BIN chunks), clusters face UV centers and samples the matching
// colors from Textures/colormap.png. No external deps (PNG decoded via zlib).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

// --- minimal PNG (truecolor/RGBA, non-interlaced) decoder ---
function decodePng( buf ) {
	let pos = 8;
	let w = 0, h = 0, bitDepth = 0, colorType = 0;
	const idat = [];
	while ( pos < buf.length ) {
		const len = buf.readUInt32BE( pos );
		const type = buf.subarray( pos + 4, pos + 8 ).toString( 'ascii' );
		const data = buf.subarray( pos + 8, pos + 8 + len );
		if ( type === 'IHDR' ) {
			w = data.readUInt32BE( 0 );
			h = data.readUInt32BE( 4 );
			bitDepth = data[ 8 ];
			colorType = data[ 9 ];
		} else if ( type === 'IDAT' ) idat.push( data );
		pos += 12 + len;
	}
	if ( bitDepth !== 8 || ( colorType !== 6 && colorType !== 2 ) ) {
		throw new Error( `unsupported png: depth ${ bitDepth } type ${ colorType }` );
	}
	const channels = colorType === 6 ? 4 : 3;
	const raw = inflateSync( Buffer.concat( idat ) );
	const stride = w * channels;
	const out = Buffer.alloc( h * stride );
	let p = 0;
	for ( let y = 0; y < h; y ++ ) {
		const filter = raw[ p ++ ];
		for ( let x = 0; x < stride; x ++ ) {
			const v = raw[ p ++ ];
			const a = x >= channels ? out[ y * stride + x - channels ] : 0;
			const b = y > 0 ? out[ ( y - 1 ) * stride + x ] : 0;
			const c = x >= channels && y > 0 ? out[ ( y - 1 ) * stride + x - channels ] : 0;
			let pred = 0;
			if ( filter === 1 ) pred = a;
			else if ( filter === 2 ) pred = b;
			else if ( filter === 3 ) pred = ( a + b ) >> 1;
			else if ( filter === 4 ) {
				const pp = a + b - c;
				const pa = Math.abs( pp - a ), pb = Math.abs( pp - b ), pc = Math.abs( pp - c );
				pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
			}
			out[ y * stride + x ] = ( v + pred ) & 0xff;
		}
	}
	return { w, h, channels, data: out };
}

function parseGlb( path ) {
	const buf = readFileSync( path );
	const jsonLen = buf.readUInt32LE( 12 );
	const json = JSON.parse( buf.subarray( 20, 20 + jsonLen ).toString( 'utf8' ) );
	const binStart = 20 + jsonLen + 8;
	return { json, bin: buf.subarray( binStart ) };
}

function readAccessor( glb, idx ) {
	const acc = glb.json.accessors[ idx ];
	const bv = glb.json.bufferViews[ acc.bufferView ];
	const compBytes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[ acc.componentType ];
	const compCount = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[ acc.type ];
	const start = ( bv.byteOffset ?? 0 ) + ( acc.byteOffset ?? 0 );
	const len = acc.count * compCount * compBytes;
	const slice = glb.bin.subarray( start, start + len );
	const read = {
		5126: ( o ) => slice.readFloatLE( o ),
		5123: ( o ) => slice.readUInt16LE( o ),
		5125: ( o ) => slice.readUInt32LE( o ),
		5121: ( o ) => slice.readUInt8( o ),
	}[ acc.componentType ];
	const out = [];
	for ( let i = 0; i < acc.count; i ++ ) {
		const v = [];
		for ( let c = 0; c < compCount; c ++ ) v.push( read( i * compCount * compBytes + c * compBytes ) );
		out.push( v );
	}
	return out;
}

const glbPath = process.argv[ 2 ];
const pngPath = process.argv[ 3 ];
const glb = parseGlb( glbPath );
const png = decodePng( readFileSync( pngPath ) );

function samplePng( u, v ) {
	const x = Math.min( png.w - 1, Math.max( 0, Math.round( u * png.w - 0.5 ) ) );
	const y = Math.min( png.h - 1, Math.max( 0, Math.round( ( 1 - v ) * png.h - 0.5 ) ) );
	const i = ( y * png.w + x ) * png.channels;
	return [ png.data[ i ], png.data[ i + 1 ], png.data[ i + 2 ] ];
}

for ( const node of glb.json.nodes ) {
	if ( node.mesh === undefined ) continue;
	const mesh = glb.json.meshes[ node.mesh ];
	const prim = mesh.primitives[ 0 ];
	const uvs = readAccessor( glb, prim.attributes.TEXCOORD_0 );
	const indices = readAccessor( glb, prim.indices );
	const clusters = new Map();
	for ( let f = 0; f < indices.length / 3; f ++ ) {
		const tri = [ indices[ f * 3 ][ 0 ], indices[ f * 3 + 1 ][ 0 ], indices[ f * 3 + 2 ][ 0 ] ];
		const cu = ( uvs[ tri[ 0 ] ][ 0 ] + uvs[ tri[ 1 ] ][ 0 ] + uvs[ tri[ 2 ] ][ 0 ] ) / 3;
		const cv = ( uvs[ tri[ 0 ] ][ 1 ] + uvs[ tri[ 1 ] ][ 1 ] + uvs[ tri[ 2 ] ][ 1 ] ) / 3;
		const key = `${ cu.toFixed( 2 ) },${ cv.toFixed( 2 ) }`;
		clusters.set( key, ( clusters.get( key ) ?? 0 ) + 1 );
	}
	const sorted = [ ...clusters.entries() ].sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 10 );
	console.log( `\n--- ${ node.name } (${ indices.length / 3 } tris, ${ clusters.size } UV clusters)` );
	for ( const [ key, n ] of sorted ) {
		const [ u, v ] = key.split( ',' ).map( Number );
		console.log( `   uv(${ u.toFixed( 2 ) },${ v.toFixed( 2 ) }) x${ String( n ).padStart( 3 ) } -> rgb(${ samplePng( u, v ).join( ',' ) })` );
	}
}
