import { CELL_RAW, GRID_SCALE } from '../../Track.js';
import { BOT_TRACK_HALF_WIDTH, BOT_TRACK_SAMPLE_SPACING } from '../config/BotConstants.js';

const WORLD_CELL_SIZE = CELL_RAW * GRID_SCALE;
const WORLD_CELL_HALF = WORLD_CELL_SIZE * 0.5;

function centerOf( cell ) {
	return {
		x: ( cell[ 0 ] + 0.5 ) * WORLD_CELL_SIZE,
		y: 0,
		z: ( cell[ 1 ] + 0.5 ) * WORLD_CELL_SIZE,
	};
}

function directionBetween( from, to ) {
	return {
		x: Math.sign( to[ 0 ] - from[ 0 ] ),
		z: Math.sign( to[ 1 ] - from[ 1 ] ),
	};
}

function distance( a, b ) {
	return Math.hypot( b.x - a.x, b.y - a.y, b.z - a.z );
}

function appendPoint( points, point ) {
	const last = points[ points.length - 1 ];
	if ( last && distance( last, point ) < 1e-8 ) return;
	points.push( point );
}

function appendLine( points, start, end, denseSpacing ) {
	const length = distance( start, end );
	const count = Math.max( 1, Math.ceil( length / denseSpacing ) );
	for ( let i = 0; i <= count; i ++ ) {
		const t = i / count;
		appendPoint( points, {
			x: start.x + ( end.x - start.x ) * t,
			y: start.y + ( end.y - start.y ) * t,
			z: start.z + ( end.z - start.z ) * t,
		} );
	}
}

function normalizeAngle( angle ) {
	let value = angle;
	while ( value > Math.PI ) value -= Math.PI * 2;
	while ( value < - Math.PI ) value += Math.PI * 2;
	return value;
}

function appendCorner( points, cell, fromDirection, toDirection, denseSpacing ) {
	const center = centerOf( cell );
	const start = {
		x: center.x + fromDirection.x * WORLD_CELL_HALF,
		y: 0,
		z: center.z + fromDirection.z * WORLD_CELL_HALF,
	};
	const end = {
		x: center.x + toDirection.x * WORLD_CELL_HALF,
		y: 0,
		z: center.z + toDirection.z * WORLD_CELL_HALF,
	};
	const arcCenter = {
		x: center.x + ( fromDirection.x + toDirection.x ) * WORLD_CELL_HALF,
		y: 0,
		z: center.z + ( fromDirection.z + toDirection.z ) * WORLD_CELL_HALF,
	};
	const startAngle = Math.atan2( start.z - arcCenter.z, start.x - arcCenter.x );
	const endAngle = Math.atan2( end.z - arcCenter.z, end.x - arcCenter.x );
	const sweep = normalizeAngle( endAngle - startAngle );
	const arcLength = Math.abs( sweep ) * WORLD_CELL_HALF;
	const count = Math.max( 2, Math.ceil( arcLength / denseSpacing ) );
	for ( let i = 0; i <= count; i ++ ) {
		const angle = startAngle + sweep * ( i / count );
		appendPoint( points, {
			x: arcCenter.x + Math.cos( angle ) * WORLD_CELL_HALF,
			y: 0,
			z: arcCenter.z + Math.sin( angle ) * WORLD_CELL_HALF,
		} );
	}
}

function buildDenseCenterPath( orderedCells, denseSpacing, closed ) {
	const dense = [];
	const first = orderedCells[ 0 ];
	const firstCenter = centerOf( first );
	const firstExit = directionBetween( first, orderedCells[ 1 ] );
	appendLine( dense, firstCenter, {
		x: firstCenter.x + firstExit.x * WORLD_CELL_HALF,
		y: 0,
		z: firstCenter.z + firstExit.z * WORLD_CELL_HALF,
	}, denseSpacing );

	const interiorEnd = closed ? orderedCells.length : orderedCells.length - 1;
	for ( let i = 1; i < interiorEnd; i ++ ) {
		const previous = orderedCells[ i - 1 ];
		const cell = orderedCells[ i ];
		const next = orderedCells[ ( i + 1 ) % orderedCells.length ];
		const fromDirection = directionBetween( cell, previous );
		const toDirection = directionBetween( cell, next );
		const center = centerOf( cell );
		const start = {
			x: center.x + fromDirection.x * WORLD_CELL_HALF,
			y: 0,
			z: center.z + fromDirection.z * WORLD_CELL_HALF,
		};
		const end = {
			x: center.x + toDirection.x * WORLD_CELL_HALF,
			y: 0,
			z: center.z + toDirection.z * WORLD_CELL_HALF,
		};
		if ( fromDirection.x === - toDirection.x && fromDirection.z === - toDirection.z ) {
			appendLine( dense, start, end, denseSpacing );
		} else {
			appendCorner( dense, cell, fromDirection, toDirection, denseSpacing );
		}
	}

	if ( closed ) {
		const finishEntry = directionBetween( first, orderedCells[ orderedCells.length - 1 ] );
		appendLine( dense, {
			x: firstCenter.x + finishEntry.x * WORLD_CELL_HALF,
			y: 0,
			z: firstCenter.z + finishEntry.z * WORLD_CELL_HALF,
		}, firstCenter, denseSpacing );
	} else {
		const last = orderedCells[ orderedCells.length - 1 ];
		const previous = orderedCells[ orderedCells.length - 2 ];
		const lastCenter = centerOf( last );
		const entry = directionBetween( last, previous );
		appendLine( dense, {
			x: lastCenter.x + entry.x * WORLD_CELL_HALF,
			y: 0,
			z: lastCenter.z + entry.z * WORLD_CELL_HALF,
		}, lastCenter, denseSpacing );
	}

	return dense;
}

function cumulativeLengths( points ) {
	const cumulative = [ 0 ];
	for ( let i = 1; i < points.length; i ++ ) {
		cumulative.push( cumulative[ i - 1 ] + distance( points[ i - 1 ], points[ i ] ) );
	}
	return cumulative;
}

function interpolateAtDistance( points, cumulative, target, cursor ) {
	let index = cursor;
	while ( index + 1 < cumulative.length && cumulative[ index + 1 ] < target ) index ++;
	const start = points[ index ];
	const end = points[ Math.min( index + 1, points.length - 1 ) ];
	const segmentLength = Math.max( 1e-9, cumulative[ index + 1 ] - cumulative[ index ] );
	const t = Math.max( 0, Math.min( 1, ( target - cumulative[ index ] ) / segmentLength ) );
	return {
		point: {
			x: start.x + ( end.x - start.x ) * t,
			y: start.y + ( end.y - start.y ) * t,
			z: start.z + ( end.z - start.z ) * t,
		},
		cursor: index,
	};
}

/**
 * Sample a validated grid track by world distance. Closed paths start at the
 * finish and follow its authored forward direction; open paths run start to
 * finish and include both endpoints.
 * @param {Array<[number, number, string, number]>} orderedCells
 * @param {{ spacing?: number, halfWidth?: number, denseSpacing?: number, closed?: boolean }} [options]
 */
export function sampleTrackPath( orderedCells, options = {} ) {
	if ( ! Array.isArray( orderedCells ) || orderedCells.length < 2 ) {
		throw new TypeError( 'A track path needs at least two ordered cells.' );
	}
	const closed = options.closed !== false;
	const requestedSpacing = Number( options.spacing );
	const spacing = Number.isFinite( requestedSpacing ) && requestedSpacing > 0
		? requestedSpacing
		: BOT_TRACK_SAMPLE_SPACING;
	const halfWidth = Number.isFinite( options.halfWidth )
		? Math.max( 0.5, Number( options.halfWidth ) )
		: BOT_TRACK_HALF_WIDTH;
	const denseSpacing = Number.isFinite( options.denseSpacing )
		? Math.max( 0.05, Number( options.denseSpacing ) )
		: Math.min( 0.2, spacing * 0.25 );
	const dense = buildDenseCenterPath( orderedCells, denseSpacing, closed );
	const cumulative = cumulativeLengths( dense );
	const length = cumulative[ cumulative.length - 1 ];
	if ( ! Number.isFinite( length ) || length <= 0 ) {
		throw new RangeError( 'Track center path has zero or invalid length.' );
	}

	const sampleCount = closed
		? Math.max( 8, Math.ceil( length / spacing ) )
		: Math.max( 2, Math.ceil( length / spacing ) + 1 );
	const actualSpacing = closed ? length / sampleCount : length / ( sampleCount - 1 );
	const points = [];
	let cursor = 0;
	for ( let i = 0; i < sampleCount; i ++ ) {
		const result = interpolateAtDistance( dense, cumulative, i * actualSpacing, cursor );
		cursor = result.cursor;
		points.push( {
			index: i,
			s: i * actualSpacing,
			position: result.point,
			tangent: { x: 0, y: 0, z: 1 },
			surfaceNormal: { x: 0, y: 1, z: 0 },
			lateral: { x: 1, y: 0, z: 0 },
			leftWidth: halfWidth,
			rightWidth: halfWidth,
			curvature: 0,
			slope: 0,
			banking: 0,
			baseSpeedLimit: 0,
			segmentId: Math.min(
				orderedCells.length - 1,
				Math.floor( i * orderedCells.length / sampleCount ),
			),
		} );
	}

	for ( let i = 0; i < points.length; i ++ ) {
		const previous = points[
			closed ? ( i - 1 + points.length ) % points.length : Math.max( 0, i - 1 )
		].position;
		const next = points[
			closed ? ( i + 1 ) % points.length : Math.min( points.length - 1, i + 1 )
		].position;
		let tx = next.x - previous.x;
		let ty = next.y - previous.y;
		let tz = next.z - previous.z;
		const tangentLength = Math.hypot( tx, ty, tz );
		if ( tangentLength <= 1e-9 ) {
			tx = 0;
			ty = 0;
			tz = 1;
		} else {
			tx /= tangentLength;
			ty /= tangentLength;
			tz /= tangentLength;
		}
		const lateralLength = Math.hypot( tz, tx );
		points[ i ].tangent = { x: tx, y: ty, z: tz };
		points[ i ].lateral = lateralLength > 1e-9
			? { x: tz / lateralLength, y: 0, z: - tx / lateralLength }
			: { x: 1, y: 0, z: 0 };
		points[ i ].slope = Math.asin( Math.max( - 1, Math.min( 1, ty ) ) );
	}

	return { points, length, spacing: actualSpacing, closed };
}
