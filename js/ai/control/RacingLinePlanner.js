export const RACING_LINE_PHASES = Object.freeze( {
	NONE: 'NONE',
	ENTRY: 'ENTRY',
	APEX: 'APEX',
	EXIT: 'EXIT',
} );

/** @typedef {{s:number, curvature:number}} CornerApex */
/** @typedef {{id:number, sign:number, start:number, end:number, apices:CornerApex[]}} CornerGroup */

function clamp( value, min, max ) {
	return Math.max( min, Math.min( max, value ) );
}

function smoothstep( edge0, edge1, value ) {
	if ( edge1 <= edge0 ) return value >= edge1 ? 1 : 0;
	const t = clamp( ( value - edge0 ) / ( edge1 - edge0 ), 0, 1 );
	return t * t * ( 3 - 2 * t );
}

function lerp( from, to, amount ) {
	return from + ( to - from ) * amount;
}

function profileModelKey( profile ) {
	return [
		profile.racingLineCurvatureThreshold ?? 0.025,
		profile.racingLineSampleSpacing ?? 1,
		profile.racingLineCompoundGap ?? 5,
		profile.racingLineSwitchbackGap ?? 2.5,
	].join( '|' );
}

/**
 * Builds stable, track-derived corner groups once instead of choosing a new
 * strongest curvature sample every tick. Short same-direction gaps form one
 * compound corner and retain every constituent apex.
 * @param {import('../track/TrackNavigationModel.js').TrackNavigationModel} track
 * @param {any} profile
 * @returns {CornerGroup[]}
 */
function buildCornerGroups( track, profile ) {
	const requestedSpacing = Math.max( 0.25, profile.racingLineSampleSpacing ?? 1 );
	const threshold = Math.max( 0, profile.racingLineCurvatureThreshold ?? 0.025 );
	const compoundGap = Math.max( 0, profile.racingLineCompoundGap ?? 5 );
	const intervalCount = Math.max( 1, Math.ceil( track.length / requestedSpacing ) );
	const spacing = track.length / intervalCount;
	const sampleCount = track.closed ? intervalCount : intervalCount + 1;
	/** @type {Array<{sign:number,start:number,end:number,apices:CornerApex[],lastIndex:number}>} */
	const primitives = [];
	let active = null;

	for ( let index = 0; index < sampleCount; index ++ ) {
		const s = Math.min( track.length, index * spacing );
		const curvature = track.sampleAtS( s ).curvature;
		const sign = Math.abs( curvature ) >= threshold ? Math.sign( curvature ) : 0;
		if ( sign === 0 ) {
			active = null;
			continue;
		}
		if ( ! active || active.sign !== sign || active.lastIndex !== index - 1 ) {
			active = {
				sign,
				start: s,
				end: s,
				apices: [ { s, curvature } ],
				lastIndex: index,
			};
			primitives.push( active );
			continue;
		}
		active.end = s;
		active.lastIndex = index;
		if ( Math.abs( curvature ) > Math.abs( active.apices[ 0 ].curvature ) ) {
			active.apices[ 0 ] = { s, curvature };
		}
	}

	/** @type {Array<Omit<CornerGroup, 'id'>>} */
	let groups = [];
	for ( const primitive of primitives ) {
		const previous = groups.at( - 1 );
		if (
			previous
			&& previous.sign === primitive.sign
			&& primitive.start - previous.end <= compoundGap + 1e-9
		) {
			previous.end = primitive.end;
			previous.apices.push( ...primitive.apices );
		} else {
			groups.push( {
				sign: primitive.sign,
				start: primitive.start,
				end: primitive.end,
				apices: primitive.apices.map( ( apex ) => ( { ...apex } ) ),
			} );
		}
	}

	if ( track.closed && groups.length > 1 ) {
		const first = groups[ 0 ];
		const last = groups.at( - 1 );
		const circularGap = first.start + track.length - last.end;
		if ( first.sign === last.sign && circularGap <= compoundGap + 1e-9 ) {
			const wrapped = {
				sign: last.sign,
				start: last.start,
				end: first.end + track.length,
				apices: [
					...last.apices.map( ( apex ) => ( { ...apex } ) ),
					...first.apices.map( ( apex ) => ( {
						s: apex.s + track.length,
						curvature: apex.curvature,
					} ) ),
				],
			};
			groups = [ wrapped, ...groups.slice( 1, - 1 ) ];
		}
	}

	return groups.map( ( group, id ) => ( { id, ...group } ) );
}

function nearestApexIndex( corner, s ) {
	let bestIndex = 0;
	let bestDistance = Infinity;
	for ( let index = 0; index < corner.apices.length; index ++ ) {
		const distance = Math.abs( corner.apices[ index ].s - s );
		if ( distance < bestDistance ) {
			bestDistance = distance;
			bestIndex = index;
		}
	}
	return bestIndex;
}

function cornerOffsets( track, corner, s, context ) {
	const current = track.sampleAtS( s );
	const halfVehicle = Math.max( 0, context.vehicleWidth * 0.5 );
	const safetyMargin = Math.max( 0, context.profile.edgeSafetyMargin ?? 0.4 ) + halfVehicle;
	let leftWidth = current.leftWidth;
	let rightWidth = current.rightWidth;
	for ( const apex of corner.apices ) {
		const sample = track.sampleAtS( apex.s );
		leftWidth = Math.min( leftWidth, sample.leftWidth );
		rightWidth = Math.min( rightWidth, sample.rightWidth );
	}
	const leftAvailable = Math.max( 0, leftWidth - safetyMargin );
	const rightAvailable = Math.max( 0, rightWidth - safetyMargin );
	const requested = Math.max( 0, context.profile.racingLineBias ?? 0 );
	const outsideRequested = requested * clamp(
		context.profile.racingLineOutsideScale ?? 1,
		0,
		1,
	);
	return corner.sign < 0
		? {
			inside: - Math.min( requested, leftAvailable ),
			outside: Math.min( outsideRequested, rightAvailable ),
		}
		: {
			inside: Math.min( requested, rightAvailable ),
			outside: - Math.min( outsideRequested, leftAvailable ),
		};
}

/**
 * @param {CornerGroup[]} corners
 * @param {import('../track/TrackNavigationModel.js').TrackNavigationModel} track
 */
function cornerInstances( corners, track ) {
	const shifts = track.closed ? [ - 2, - 1, 0, 1, 2 ] : [ 0 ];
	const instances = [];
	for ( const corner of corners ) {
		for ( const shiftCount of shifts ) {
			const shift = shiftCount * track.length;
			instances.push( {
				...corner,
				start: corner.start + shift,
				end: corner.end + shift,
				apices: corner.apices.map( ( apex ) => ( { ...apex, s: apex.s + shift } ) ),
				directPrevious: null,
				directNext: null,
			} );
		}
	}
	instances.sort( ( a, b ) => a.apices[ 0 ].s - b.apices[ 0 ].s || a.id - b.id );
	return instances;
}

/**
 * Deterministic outside → apex → outside racing line derived only from track
 * geometry. Corner identity is stable across ticks and short compound bends.
 */
export class RacingLinePlanner {

	constructor() {
		this._track = null;
		this._modelKey = '';
		/** @type {CornerGroup[]} */
		this._corners = [];
	}

	/**
	 * @param {{
	 *   track: import('../track/TrackNavigationModel.js').TrackNavigationModel,
	 *   s: number,
	 *   vehicleWidth: number,
	 *   profile: any,
	 * }} context
	 */
	plan( context ) {
		const { track, profile } = context;
		if ( profile.racingLineStrategy !== 'apex' ) return this._emptyResult();

		const modelKey = profileModelKey( profile );
		if ( this._track !== track || this._modelKey !== modelKey ) {
			this._track = track;
			this._modelKey = modelKey;
			this._corners = buildCornerGroups( track, profile );
		}
		if ( this._corners.length === 0 ) return this._emptyResult();

		const queryS = track.closed
			? ( ( context.s % track.length ) + track.length ) % track.length
			: clamp( context.s, 0, track.length );
		const entryStart = Math.max( 0, profile.racingLineEntryBlendStart ?? 1.5 );
		const entryEnd = Math.max( entryStart, profile.racingLineEntryBlendEnd ?? 7 );
		const exitStart = Math.max( 0, profile.racingLineExitBlendStart ?? 1.25 );
		const exitEnd = Math.max( exitStart, profile.racingLineExitBlendEnd ?? 6 );
		const switchbackGap = Math.max( 0, profile.racingLineSwitchbackGap ?? 2.5 );
		const instances = cornerInstances( this._corners, track );

		for ( let index = 1; index < instances.length; index ++ ) {
			const previous = instances[ index - 1 ];
			const next = instances[ index ];
			const gap = next.start - previous.end;
			if ( previous.sign !== next.sign && gap <= switchbackGap + 1e-9 ) {
				previous.directNext = next;
				next.directPrevious = previous;
			}
		}

		const matching = instances.filter( ( corner ) => {
			const lastApex = corner.apices.at( - 1 ).s;
			const activeStart = corner.directPrevious
				? corner.directPrevious.apices.at( - 1 ).s + exitStart
				: corner.start - entryEnd;
			const activeEnd = corner.directNext
				? lastApex + exitStart
				: corner.end + exitEnd;
			return queryS >= activeStart - 1e-9 && queryS <= activeEnd + 1e-9;
		} );
		if ( matching.length === 0 ) return this._emptyResult();

		matching.sort( ( a, b ) => {
			const aFirst = a.apices[ 0 ].s;
			const aLast = a.apices.at( - 1 ).s;
			const bFirst = b.apices[ 0 ].s;
			const bLast = b.apices.at( - 1 ).s;
			const aDistance = queryS < aFirst ? aFirst - queryS : queryS > aLast ? queryS - aLast : 0;
			const bDistance = queryS < bFirst ? bFirst - queryS : queryS > bLast ? queryS - bLast : 0;
			return aDistance - bDistance || aFirst - bFirst || a.id - b.id;
		} );
		const corner = matching[ 0 ];
		const firstApex = corner.apices[ 0 ];
		const lastApex = corner.apices.at( - 1 );
		const apexIndex = nearestApexIndex( corner, queryS );
		const apex = corner.apices[ apexIndex ];
		const offsets = cornerOffsets( track, corner, queryS, context );

		if ( corner.directPrevious ) {
			const transitionStart = corner.directPrevious.apices.at( - 1 ).s + exitStart;
			const transitionEnd = firstApex.s - entryStart;
			if ( queryS < transitionEnd ) {
				const previousOffsets = cornerOffsets(
					track,
					corner.directPrevious,
					queryS,
					context,
				);
				const blend = smoothstep( transitionStart, transitionEnd, queryS );
				return this._result(
					corner,
					RACING_LINE_PHASES.ENTRY,
					lerp( previousOffsets.inside, offsets.inside, blend ),
					firstApex.s - queryS,
					firstApex.curvature,
					0,
				);
			}
		}

		if ( queryS < firstApex.s - entryStart ) {
			const apexDelta = firstApex.s - queryS;
			const blend = smoothstep( entryStart, entryEnd, apexDelta );
			return this._result(
				corner,
				RACING_LINE_PHASES.ENTRY,
				lerp( offsets.inside, offsets.outside, blend ),
				apexDelta,
				firstApex.curvature,
				0,
			);
		}

		if ( queryS <= lastApex.s + exitStart ) {
			return this._result(
				corner,
				RACING_LINE_PHASES.APEX,
				offsets.inside,
				apex.s - queryS,
				apex.curvature,
				apexIndex,
			);
		}

		const exitDelta = queryS - lastApex.s;
		const blend = smoothstep( exitStart, exitEnd, exitDelta );
		return this._result(
			corner,
			RACING_LINE_PHASES.EXIT,
			lerp( offsets.inside, offsets.outside, blend ),
			lastApex.s - queryS,
			lastApex.curvature,
			corner.apices.length - 1,
		);
	}

	_result( corner, phase, offset, apexDelta, apexCurvature, apexIndex ) {
		return {
			phase,
			cornerPhase: phase,
			cornerId: corner.id,
			cornerApexIndex: apexIndex,
			offset,
			apexDelta,
			apexCurvature,
		};
	}

	_emptyResult() {
		return {
			phase: RACING_LINE_PHASES.NONE,
			cornerPhase: RACING_LINE_PHASES.NONE,
			cornerId: null,
			cornerApexIndex: null,
			offset: 0,
			apexDelta: null,
			apexCurvature: 0,
		};
	}

	reset() {
		this._track = null;
		this._modelKey = '';
		this._corners = [];
	}
}
