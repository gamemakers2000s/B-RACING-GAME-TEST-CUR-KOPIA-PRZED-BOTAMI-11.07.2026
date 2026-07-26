import { BOT_WORLD_SPEED_LIMIT } from '../config/BotConstants.js';

/**
 * Deterministic curvature profile followed by fixed-count acceleration and
 * braking passes. Mutates `baseSpeedLimit` on each navigation point.
 * @param {Array<{
 *   curvature:number,
 *   slope:number,
 *   leftWidth:number,
 *   rightWidth:number,
 *   baseSpeedLimit:number,
 * }>} points
 * @param {number} spacing
 * @param {{
 *   maxSpeed?: number,
 *   minSpeed?: number,
 *   maxLateralAcceleration?: number,
 *   maxAcceleration?: number,
 *   maxBraking?: number,
 *   closedIterations?: number,
 *   closed?: boolean,
 *   endSpeed?: number,
 * }} [options]
 */
export function buildTrackSpeedProfile( points, spacing, options = {} ) {
	if ( ! Array.isArray( points ) || points.length === 0 ) {
		throw new TypeError( 'Speed profile requires navigation points.' );
	}
	const maxSpeed = Number.isFinite( options.maxSpeed ) ? Math.max( 1, options.maxSpeed ) : BOT_WORLD_SPEED_LIMIT;
	const minSpeed = Number.isFinite( options.minSpeed ) ? Math.max( 0.5, options.minSpeed ) : 3.8;
	const maxLat = Number.isFinite( options.maxLateralAcceleration )
		? Math.max( 1, options.maxLateralAcceleration )
		: 80;
	const maxAcceleration = Number.isFinite( options.maxAcceleration )
		? Math.max( 0.1, options.maxAcceleration )
		: 4.8;
	const maxBraking = Number.isFinite( options.maxBraking )
		? Math.max( 0.1, options.maxBraking )
		: 10.5;
	const ds = Number.isFinite( spacing ) && spacing > 0 ? spacing : 1;
	const profile = new Float64Array( points.length );
	const closed = options.closed !== false;

	for ( let i = 0; i < points.length; i ++ ) {
		const point = points[ i ];
		const curvature = Math.max( 1e-4, Math.abs( point.curvature ) );
		const curveSpeed = Math.sqrt( maxLat / curvature );
		const slopeFactor = Math.max( 0.72, 1 - Math.max( 0, point.slope ) * 0.32 );
		const width = Math.max( 1, Math.min( point.leftWidth, point.rightWidth ) );
		const widthFactor = Math.min( 1, 0.82 + width * 0.06 );
		const speed = Math.max( minSpeed, Math.min( maxSpeed, curveSpeed * slopeFactor * widthFactor ) );
		profile[ i ] = Number.isFinite( speed ) ? speed : minSpeed;
	}

	const iterations = Math.max( 1, Math.min( 12, options.closedIterations ?? 5 ) | 0 );
	if ( closed ) {
		for ( let iteration = 0; iteration < iterations; iteration ++ ) {
			for ( let i = 0; i < profile.length; i ++ ) {
				const previous = ( i - 1 + profile.length ) % profile.length;
				const reachable = Math.sqrt( profile[ previous ] ** 2 + 2 * maxAcceleration * ds );
				profile[ i ] = Math.min( profile[ i ], reachable );
			}
			for ( let i = profile.length - 1; i >= 0; i -- ) {
				const next = ( i + 1 ) % profile.length;
				const brakeReachable = Math.sqrt( profile[ next ] ** 2 + 2 * maxBraking * ds );
				profile[ i ] = Math.min( profile[ i ], brakeReachable );
			}
		}
	} else {
		const endSpeed = Number.isFinite( options.endSpeed ) ? Math.max( 0, options.endSpeed ) : 0;
		profile[ profile.length - 1 ] = endSpeed;
		for ( let i = profile.length - 2; i >= 0; i -- ) {
			const brakeReachable = Math.sqrt( profile[ i + 1 ] ** 2 + 2 * maxBraking * ds );
			profile[ i ] = Math.min( profile[ i ], brakeReachable );
		}
		for ( let i = 1; i < profile.length; i ++ ) {
			const reachable = Math.sqrt( profile[ i - 1 ] ** 2 + 2 * maxAcceleration * ds );
			profile[ i ] = Math.min( profile[ i ], reachable );
		}
	}

	for ( let i = 0; i < points.length; i ++ ) {
		points[ i ].baseSpeedLimit = Number.isFinite( profile[ i ] ) ? profile[ i ] : minSpeed;
	}
	return profile;
}
