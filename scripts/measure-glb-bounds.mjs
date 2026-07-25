// Measure wheel vs body embedding in the Kenney GLB trucks: parses the GLB
// JSON chunk, walks the node hierarchy and prints world-space AABBs for nodes
// whose names contain wheel/body. No external deps.
import { readFileSync } from 'node:fs';

function parseGlbJson( path ) {
	const buf = readFileSync( path );
	const jsonLen = buf.readUInt32LE( 12 );
	return JSON.parse( buf.subarray( 20, 20 + jsonLen ).toString( 'utf8' ) );
}

function mat4FromTRS( node ) {
	const t = node.translation ?? [ 0, 0, 0 ];
	const r = node.rotation ?? [ 0, 0, 0, 1 ];
	const s = node.scale ?? [ 1, 1, 1 ];
	const [ x, y, z, w ] = r;
	const x2 = x + x, y2 = y + y, z2 = z + z;
	const xx = x * x2, xy = x * y2, xz = x * z2;
	const yy = y * y2, yz = y * z2, zz = z * z2;
	const wx = w * x2, wy = w * y2, wz = w * z2;
	return [
		( 1 - ( yy + zz ) ) * s[ 0 ], ( xy + wz ) * s[ 0 ], ( xz - wy ) * s[ 0 ], 0,
		( xy - wz ) * s[ 1 ], ( 1 - ( xx + zz ) ) * s[ 1 ], ( yz + wx ) * s[ 1 ], 0,
		( xz + wy ) * s[ 2 ], ( yz - wx ) * s[ 2 ], ( 1 - ( xx + yy ) ) * s[ 2 ], 0,
		t[ 0 ], t[ 1 ], t[ 2 ], 1,
	];
}

function mul( a, b ) {
	const out = new Array( 16 );
	for ( let c = 0; c < 4; c ++ ) for ( let r = 0; r < 4; r ++ ) {
		out[ c * 4 + r ] = a[ r ] * b[ c * 4 ] + a[ 4 + r ] * b[ c * 4 + 1 ] + a[ 8 + r ] * b[ c * 4 + 2 ] + a[ 12 + r ] * b[ c * 4 + 3 ];
	}
	return out;
}

function applyPoint( m, p ) {
	return [
		m[ 0 ] * p[ 0 ] + m[ 4 ] * p[ 1 ] + m[ 8 ] * p[ 2 ] + m[ 12 ],
		m[ 1 ] * p[ 0 ] + m[ 5 ] * p[ 1 ] + m[ 9 ] * p[ 2 ] + m[ 13 ],
		m[ 2 ] * p[ 0 ] + m[ 6 ] * p[ 1 ] + m[ 10 ] * p[ 2 ] + m[ 14 ],
	];
}

function measure( path ) {
	const glb = parseGlbJson( path );
	const I = new Float64Array( [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 ] );
	const results = [];
	function walk( idx, parentM ) {
		const node = glb.nodes[ idx ];
		const m = node.matrix ?? mul( parentM, mat4FromTRS( node ) );
		if ( node.mesh !== undefined ) {
			const prim = glb.meshes[ node.mesh ].primitives[ 0 ];
			const acc = glb.accessors[ prim.attributes.POSITION ];
			if ( acc?.min && acc?.max ) {
				const corners = [];
				for ( const x of [ acc.min[ 0 ], acc.max[ 0 ] ] )
					for ( const y of [ acc.min[ 1 ], acc.max[ 1 ] ] )
						for ( const z of [ acc.min[ 2 ], acc.max[ 2 ] ] )
							corners.push( applyPoint( m, [ x, y, z ] ) );
				const min = [ 0, 1, 2 ].map( ( i ) => Math.min( ...corners.map( ( c ) => c[ i ] ) ) );
				const max = [ 0, 1, 2 ].map( ( i ) => Math.max( ...corners.map( ( c ) => c[ i ] ) ) );
				results.push( { name: node.name, min, max } );
			}
		}
		for ( const c of node.children ?? [] ) walk( c, m );
	}
	const scene = glb.scenes[ glb.scene ?? 0 ];
	for ( const idx of scene.nodes ) walk( idx, [ ...I ] );
	return results;
}

const fmt = ( v ) => v.map( ( n ) => n.toFixed( 3 ) ).join( ', ' );
for ( const arg of process.argv.slice( 2 ) ) {
	console.log( `\n=== ${ arg } ===` );
	for ( const r of measure( arg ) ) {
		console.log( `${ r.name.padEnd( 28 ) } min[${ fmt( r.min ) }]  max[${ fmt( r.max ) }]` );
	}
}
