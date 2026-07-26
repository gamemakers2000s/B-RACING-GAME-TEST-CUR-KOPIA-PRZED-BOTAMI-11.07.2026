import { describe, expect, it } from 'vitest';
import { RacingLinePlanner } from '../../../js/ai/control/RacingLinePlanner.js';

function segmentCurve( s, start, peak, end, sign ) {
	if ( s < start || s > end ) return 0;
	const radius = Math.max( peak - start, end - peak );
	return sign * ( 0.08 + 0.2 * ( 1 - Math.abs( s - peak ) / radius ) );
}

function syntheticTrack( { length = 50, closed = false, curvatureAt } ) {
	return /** @type {any} */ ( {
		id: 'synthetic',
		length,
		closed,
		sampleAtS( requestedS, lateralOffset = 0 ) {
			const s = closed
				? ( ( requestedS % length ) + length ) % length
				: Math.max( 0, Math.min( length, requestedS ) );
			return {
				s,
				position: { x: s, y: 0, z: lateralOffset },
				tangent: { x: 1, y: 0, z: 0 },
				surfaceNormal: { x: 0, y: 1, z: 0 },
				lateral: { x: 0, y: 0, z: 1 },
				leftWidth: 3.2,
				rightWidth: 3.2,
				curvature: curvatureAt( s ),
				baseSpeedLimit: 18,
			};
		},
	} );
}

const profile = {
	racingLineStrategy: 'apex',
	racingLineCurvatureThreshold: 0.05,
	racingLineSampleSpacing: 1,
	racingLineCompoundGap: 5,
	racingLineSwitchbackGap: 2.5,
	racingLineEntryBlendStart: 1.5,
	racingLineEntryBlendEnd: 8,
	racingLineExitBlendStart: 1.25,
	racingLineExitBlendEnd: 6,
	racingLineBias: 2.1,
	racingLineOutsideScale: 0.25,
	edgeSafetyMargin: 0.4,
};

function plan( planner, track, s, vehicleWidth = 1.15 ) {
	return planner.plan( { track, s, vehicleWidth, profile } );
}

describe( 'stable track-derived racing line', () => {
	it( 'merges short same-direction gaps and holds the inside line', () => {
		const track = syntheticTrack( {
			curvatureAt: ( s ) => (
				segmentCurve( s, 9, 12, 15, - 1 )
				|| segmentCurve( s, 18, 20, 23, - 1 )
			),
		} );
		const planner = new RacingLinePlanner();
		const first = plan( planner, track, 12 );
		const gap = plan( planner, track, 16.5 );
		const second = plan( planner, track, 20 );

		expect( first.cornerId ).toBe( second.cornerId );
		expect( gap.cornerId ).toBe( first.cornerId );
		expect( gap.cornerPhase ).toBe( 'APEX' );
		expect( gap.offset ).toBeLessThan( 0 );
		expect( first.cornerApexIndex ).toBe( 0 );
		expect( second.cornerApexIndex ).toBe( 1 );
	} );

	it( 'transitions directly between opposite inside lines in a switchback', () => {
		const track = syntheticTrack( {
			curvatureAt: ( s ) => (
				segmentCurve( s, 9, 12, 15, 1 )
				|| segmentCurve( s, 16, 19, 22, - 1 )
			),
		} );
		const planner = new RacingLinePlanner();
		const firstApex = plan( planner, track, 12 );
		const transition = plan( planner, track, 14 );
		const secondEntry = plan( planner, track, 17 );

		expect( firstApex.offset ).toBeGreaterThan( 0 );
		expect( transition.cornerId ).not.toBe( firstApex.cornerId );
		expect( transition.cornerPhase ).toBe( 'ENTRY' );
		expect( secondEntry.offset ).toBeLessThan( 0 );
	} );

	it( 'keeps one corner id across the circuit seam', () => {
		const curvatureAt = ( s ) => (
			segmentCurve( s, 34, 38, 40, - 1 )
			|| segmentCurve( s, 0, 1, 4, - 1 )
		);
		const track = syntheticTrack( { length: 40, closed: true, curvatureAt } );
		const planner = new RacingLinePlanner();

		expect( plan( planner, track, 38 ).cornerId ).toBe( plan( planner, track, 1 ).cornerId );
		expect( plan( planner, track, 1 ).offset ).toBeLessThan( 0 );
	} );

	it( 'does not join the beginning and end of an open sprint', () => {
		const curvatureAt = ( s ) => (
			segmentCurve( s, 34, 38, 40, - 1 )
			|| segmentCurve( s, 0, 1, 4, - 1 )
		);
		const track = syntheticTrack( { length: 40, closed: false, curvatureAt } );
		const planner = new RacingLinePlanner();

		expect( plan( planner, track, 1 ).cornerId ).not.toBe( plan( planner, track, 38 ).cornerId );
	} );

	it( 'reserves edge safety and half of a wide vehicle', () => {
		const track = syntheticTrack( {
			curvatureAt: ( s ) => segmentCurve( s, 9, 12, 15, - 1 ),
		} );
		const result = plan( new RacingLinePlanner(), track, 12, 2.4 );
		expect( Math.abs( result.offset ) ).toBeLessThanOrEqual( 3.2 - 0.4 - 1.2 );
	} );
} );
