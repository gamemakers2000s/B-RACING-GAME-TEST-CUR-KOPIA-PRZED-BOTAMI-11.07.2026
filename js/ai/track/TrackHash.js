function updateByte( hash, value ) {
	hash ^= value & 0xff;
	return Math.imul( hash, 16777619 ) >>> 0;
}

function updateInt32( hash, value ) {
	let next = hash;
	const integer = value | 0;
	next = updateByte( next, integer );
	next = updateByte( next, integer >>> 8 );
	next = updateByte( next, integer >>> 16 );
	next = updateByte( next, integer >>> 24 );
	return next;
}

function updateString( hash, value ) {
	let next = hash;
	const text = String( value );
	for ( let i = 0; i < text.length; i ++ ) {
		const code = text.charCodeAt( i );
		next = updateByte( next, code );
		next = updateByte( next, code >>> 8 );
	}
	return next;
}

/**
 * Stable FNV-1a hash with explicit field order and central quantization.
 * @param {Array<[number, number, string, number]>} cells
 * @param {Array<{gx:number,gz:number,orient:number}>} checkpoints
 * @param {Array<{
 *   position:{x:number,y:number,z:number},
 *   tangent:{x:number,y:number,z:number},
 *   curvature:number,
 *   leftWidth:number,
 *   rightWidth:number,
 * }>} points
 * @param {{ layout?: string, closed?: boolean }} [options]
 */
export function calculateTrackHash( cells, checkpoints, points, options = {} ) {
	let hash = 2166136261 >>> 0;
	hash = updateString( hash, 'track-nav-v2' );
	hash = updateString( hash, options.layout ?? 'circuit' );
	hash = updateInt32( hash, options.closed === false ? 0 : 1 );
	hash = updateInt32( hash, cells.length );
	for ( const cell of cells ) {
		hash = updateInt32( hash, cell[ 0 ] );
		hash = updateInt32( hash, cell[ 1 ] );
		hash = updateString( hash, cell[ 2 ] );
		hash = updateInt32( hash, cell[ 3 ] );
	}
	hash = updateInt32( hash, checkpoints.length );
	for ( const checkpoint of checkpoints ) {
		hash = updateInt32( hash, checkpoint.gx );
		hash = updateInt32( hash, checkpoint.gz );
		hash = updateInt32( hash, checkpoint.orient );
	}
	hash = updateInt32( hash, points.length );
	for ( const point of points ) {
		hash = updateInt32( hash, Math.round( point.position.x * 10000 ) );
		hash = updateInt32( hash, Math.round( point.position.y * 10000 ) );
		hash = updateInt32( hash, Math.round( point.position.z * 10000 ) );
		hash = updateInt32( hash, Math.round( point.tangent.x * 100000 ) );
		hash = updateInt32( hash, Math.round( point.tangent.y * 100000 ) );
		hash = updateInt32( hash, Math.round( point.tangent.z * 100000 ) );
		hash = updateInt32( hash, Math.round( point.curvature * 100000 ) );
		hash = updateInt32( hash, Math.round( point.leftWidth * 10000 ) );
		hash = updateInt32( hash, Math.round( point.rightWidth * 10000 ) );
	}
	return hash.toString( 16 ).padStart( 8, '0' );
}
