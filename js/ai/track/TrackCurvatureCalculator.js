function signedAngleXZ( a, b ) {
	const cross = a.z * b.x - a.x * b.z;
	const dot = a.x * b.x + a.z * b.z;
	return Math.atan2( cross, dot );
}

function smoothValues( values, radius, iterations, closed ) {
	let source = values.slice();
	for ( let iteration = 0; iteration < iterations; iteration ++ ) {
		const target = new Array( source.length ).fill( 0 );
		for ( let i = 0; i < source.length; i ++ ) {
			let sum = 0;
			let weight = 0;
			for ( let offset = - radius; offset <= radius; offset ++ ) {
				const index = closed
					? ( i + offset + source.length ) % source.length
					: Math.max( 0, Math.min( source.length - 1, i + offset ) );
				const localWeight = radius + 1 - Math.abs( offset );
				sum += source[ index ] * localWeight;
				weight += localWeight;
			}
			target[ i ] = sum / weight;
		}
		source = target;
	}
	return source;
}

/**
 * Mutates the path point curvature field and returns the calculated values.
 * @param {Array<{tangent: {x:number,z:number}, curvature:number}>} points
 * @param {number} spacing
 * @param {{ smoothingRadius?: number, smoothingIterations?: number, closed?: boolean }} [options]
 */
export function calculateTrackCurvature( points, spacing, options = {} ) {
	if ( ! Array.isArray( points ) || points.length < 3 ) {
		throw new TypeError( 'Curvature requires at least three path points.' );
	}
	const closed = options.closed !== false;
	const ds = Number.isFinite( spacing ) && spacing > 0 ? spacing : 1;
	const raw = new Array( points.length );
	for ( let i = 0; i < points.length; i ++ ) {
		const previous = points[
			closed ? ( i - 1 + points.length ) % points.length : Math.max( 0, i - 1 )
		].tangent;
		const next = points[
			closed ? ( i + 1 ) % points.length : Math.min( points.length - 1, i + 1 )
		].tangent;
		const value = signedAngleXZ( previous, next ) / ( 2 * ds );
		raw[ i ] = Number.isFinite( value ) ? value : 0;
	}
	const radius = Math.max( 0, Math.min( 6, options.smoothingRadius ?? 2 ) | 0 );
	const iterations = Math.max( 0, Math.min( 6, options.smoothingIterations ?? 2 ) | 0 );
	const values = radius > 0 && iterations > 0
		? smoothValues( raw, radius, iterations, closed )
		: raw;
	for ( let i = 0; i < points.length; i ++ ) points[ i ].curvature = values[ i ];
	return values;
}
