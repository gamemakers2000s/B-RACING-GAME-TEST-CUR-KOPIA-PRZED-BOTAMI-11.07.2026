import { describe, expect, it } from 'vitest';
import { TRACK_CELLS } from '../../../js/Track.js';
import { buildTrackNavigation, TrackNavigationError } from '../../../js/ai/track/TrackNavigationBuilder.js';
import { calculateTrackCurvature } from '../../../js/ai/track/TrackCurvatureCalculator.js';
import { buildTrackSpeedProfile } from '../../../js/ai/track/TrackSpeedProfileBuilder.js';
import { validateTrackTopology } from '../../../js/ai/track/TrackTopologyValidator.js';

const CHECKPOINTS = [
	{ gx: - 2, gz: 1, orient: 10 },
	{ gx: - 2, gz: - 3, orient: 22 },
];

const POINT_TO_POINT = {
	id: 'sprint',
	layout: /** @type {const} */ ( 'point-to-point' ),
	cells: /** @type {[number, number, string, number][]} */ ( [
		[ 0, 0, 'track-straight', 0 ],
		[ 0, 1, 'track-straight', 0 ],
		[ 0, 2, 'track-straight', 0 ],
		[ 0, 3, 'track-finish', 0 ],
	] ),
	checkpoints: [
		{ gx: 0, gz: 1, orient: 0 },
		{ gx: 0, gz: 2, orient: 0 },
	],
};

describe( 'TrackTopologyValidator', () => {
	it( 'walks the default track in finish-forward order', () => {
		const result = validateTrackTopology( TRACK_CELLS, CHECKPOINTS );
		expect( result.valid ).toBe( true );
		expect( result.closed ).toBe( true );
		expect( result.path ).toHaveLength( TRACK_CELLS.length );
		expect( result.path[ 0 ][ 2 ] ).toBe( 'track-finish' );
		expect( result.path[ 1 ].slice( 0, 2 ) ).toEqual( [ 0, 1 ] );
	} );

	it( 'reports an exact broken connector', () => {
		const broken = TRACK_CELLS.filter( ( cell ) => ! ( cell[ 0 ] === 0 && cell[ 1 ] === 1 ) );
		const result = validateTrackTopology( broken );
		expect( result.valid ).toBe( false );
		expect( result.errors.some( ( error ) => error.code === 'BROKEN_CONNECTION' ) ).toBe( true );
	} );

	it( 'rejects a duplicate checkpoint', () => {
		const result = validateTrackTopology( TRACK_CELLS, [ CHECKPOINTS[ 0 ], CHECKPOINTS[ 0 ] ] );
		expect( result.errors.some( ( error ) => error.code === 'DUPLICATE_CHECKPOINT' ) ).toBe( true );
	} );
} );

describe( 'TrackNavigationBuilder', () => {
	it( 'builds a stable distance-sampled model for the default track', () => {
		const first = buildTrackNavigation( {
			id: 'default',
			cells: TRACK_CELLS,
			checkpoints: CHECKPOINTS,
		}, { useCache: false } );
		const second = buildTrackNavigation( {
			id: 'default',
			cells: TRACK_CELLS.map( ( cell ) => [ ...cell ] ),
			checkpoints: CHECKPOINTS.map( ( cp ) => ( { ...cp } ) ),
		}, { useCache: false } );

		expect( first.length ).toBeGreaterThan( 50 );
		expect( first.points.length ).toBeGreaterThan( TRACK_CELLS.length );
		expect( first.hash ).toBe( second.hash );
		expect( first.points.every( ( point, index ) => (
			Number.isFinite( point.curvature )
			&& Number.isFinite( point.baseSpeedLimit )
			&& ( index === 0 || point.s > first.points[ index - 1 ].s )
		) ) ).toBe( true );
	} );

	it( 'projects and samples with closed-loop wrapping', () => {
		const model = buildTrackNavigation( {
			id: 'default',
			cells: TRACK_CELLS,
			checkpoints: CHECKPOINTS,
		}, { useCache: false } );
		const start = model.sampleAtS( 0 );
		const wrapped = model.sampleAtS( model.length );
		expect( wrapped.position.x ).toBeCloseTo( start.position.x, 6 );
		expect( wrapped.position.z ).toBeCloseTo( start.position.z, 6 );
		const projection = model.project( start.position, null, { fullSearch: true } );
		expect( projection.index ).toBe( 0 );
		expect( projection.distance ).toBeCloseTo( 0, 6 );
	} );

	it( 'throws diagnostics instead of producing a partial path', () => {
		expect( () => buildTrackNavigation( {
			id: 'broken',
			cells: [ [ 0, 0, 'track-finish', 0 ] ],
		} ) ).toThrow( TrackNavigationError );
	} );

	it( 'builds an open navigation model that clamps instead of wrapping', () => {
		const model = buildTrackNavigation( POINT_TO_POINT, { useCache: false } );
		expect( model.layout ).toBe( 'point-to-point' );
		expect( model.closed ).toBe( false );
		expect( model.start ).toEqual( { gx: 0, gz: 0, orient: 0 } );
		expect( model.finish ).toEqual( { gx: 0, gz: 3, orient: 0 } );
		const start = model.sampleAtS( - 10 );
		const finish = model.sampleAtS( model.length + 10 );
		expect( start.s ).toBe( 0 );
		expect( finish.s ).toBeCloseTo( model.length, 6 );
		expect( finish.position.z ).toBeGreaterThan( start.position.z );
		expect( finish.baseSpeedLimit ).toBe( 0 );
		const behind = model.sampleAtS( - 2.5, 0, { extrapolate: true } );
		expect( behind.position.z ).toBeLessThan( start.position.z );
	} );
} );

describe( 'curvature-aware speed profile', () => {
	it( 'keeps a straight finite and slows a sharp curve', () => {
		const points = Array.from( { length: 12 }, ( _, index ) => ( {
			tangent: { x: 0, y: 0, z: 1 },
			curvature: 0,
			slope: 0,
			leftWidth: 3,
			rightWidth: 3,
			baseSpeedLimit: 0,
			index,
		} ) );
		const curvature = calculateTrackCurvature( points, 1, {
			smoothingRadius: 0,
			smoothingIterations: 0,
		} );
		expect( curvature.every( Number.isFinite ) ).toBe( true );
		points[ 5 ].curvature = 0.5;
		const profile = buildTrackSpeedProfile( points, 1, { closedIterations: 2 } );
		expect( profile[ 5 ] ).toBeLessThan( profile[ 0 ] );
		expect( Array.from( profile ).every( Number.isFinite ) ).toBe( true );
	} );
} );
