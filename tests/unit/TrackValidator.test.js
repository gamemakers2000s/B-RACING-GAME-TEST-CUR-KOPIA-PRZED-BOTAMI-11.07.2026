import { describe, expect, it } from 'vitest';
import { TRACK_CELLS } from '../../js/Track.js';
import {
	MAX_TRACK_CELLS,
	TRACK_LAYOUTS,
	validateTrackMap,
	validateTrackTopology,
} from '../../js/maps/TrackValidator.js';

const CIRCUIT_CHECKPOINTS = [
	{ gx: - 2, gz: 1, orient: 10 },
	{ gx: - 2, gz: - 3, orient: 22 },
];

function pointToPointMap( overrides = {} ) {
	return {
		id: 'sprint',
		name: 'Sprint',
		layout: TRACK_LAYOUTS.POINT_TO_POINT,
		cells: [
			[ 0, 0, 'track-straight', 0 ],
			[ 0, 1, 'track-straight', 0 ],
			[ 0, 2, 'track-straight', 0 ],
			[ 0, 3, 'track-finish', 0 ],
		],
		checkpoints: [
			{ gx: 0, gz: 1, orient: 0 },
			{ gx: 0, gz: 2, orient: 0 },
		],
		...overrides,
	};
}

describe( 'TrackValidator circuit contract', () => {
	it( 'accepts the existing circuit and returns a canonical closed path', () => {
		const result = validateTrackMap( {
			id: 'default',
			name: 'Default',
			cells: TRACK_CELLS,
			checkpoints: CIRCUIT_CHECKPOINTS,
		} );
		expect( result.valid ).toBe( true );
		expect( result.layout ).toBe( TRACK_LAYOUTS.CIRCUIT );
		expect( result.closed ).toBe( true );
		expect( result.path ).toHaveLength( TRACK_CELLS.length );
		expect( result.map?.layout ).toBe( TRACK_LAYOUTS.CIRCUIT );
		expect( result.start ).toEqual( result.finish );
	} );

	it( 'reports duplicate cells and open connectors with stable codes', () => {
		const result = validateTrackTopology( [
			[ 0, 0, 'track-finish', 0 ],
			[ 0, 1, 'track-straight', 0 ],
			[ 0, 1, 'track-straight', 0 ],
		] );
		expect( result.valid ).toBe( false );
		expect( result.errors.map( ( error ) => error.code ) ).toEqual(
			expect.arrayContaining( [ 'DUPLICATE_CELL', 'BROKEN_CONNECTION' ] ),
		);
	} );

	it( 'rejects structural limits before topology', () => {
		const tooLarge = validateTrackMap( {
			id: 'large',
			name: 'Large',
			cells: Array.from( { length: MAX_TRACK_CELLS + 1 }, () => (
				[ 0, 0, 'track-straight', 0 ]
			) ),
		} );
		expect( tooLarge.errors.some( ( error ) => error.code === 'TRACK_TOO_LARGE' ) ).toBe( true );

		const outOfRange = validateTrackMap( {
			id: 'range',
			name: 'Range',
			cells: [ [ 128, 0, 'track-finish', 0 ] ],
		} );
		expect( outOfRange.errors.some( ( error ) => error.code === 'COORDINATE_OUT_OF_RANGE' ) ).toBe( true );
	} );
} );

describe( 'TrackValidator point-to-point contract', () => {
	it( 'accepts one connected route and infers start opposite the finish', () => {
		const result = validateTrackMap( pointToPointMap() );
		expect( result.valid ).toBe( true );
		expect( result.closed ).toBe( false );
		expect( result.path.map( ( cell ) => cell.slice( 0, 2 ) ) ).toEqual( [
			[ 0, 0 ],
			[ 0, 1 ],
			[ 0, 2 ],
			[ 0, 3 ],
		] );
		expect( result.start ).toEqual( { gx: 0, gz: 0, orient: 0 } );
		expect( result.finish ).toEqual( { gx: 0, gz: 3, orient: 0 } );
	} );

	it( 'requires the finish to face out of its open connector', () => {
		const result = validateTrackMap( pointToPointMap( {
			cells: [
				[ 0, 0, 'track-straight', 0 ],
				[ 0, 1, 'track-straight', 0 ],
				[ 0, 2, 'track-straight', 0 ],
				[ 0, 3, 'track-finish', 10 ],
			],
		} ) );
		expect( result.valid ).toBe( false );
		expect( result.errors.some( ( error ) => error.code === 'FINISH_DIRECTION_INVALID' ) ).toBe( true );
	} );

	it( 'rejects the wrong number of endpoints and a finish in the interior', () => {
		const loop = validateTrackMap( {
			id: 'open-loop',
			name: 'Open loop',
			layout: TRACK_LAYOUTS.POINT_TO_POINT,
			cells: TRACK_CELLS,
			checkpoints: [],
		} );
		expect( loop.errors.some( ( error ) => error.code === 'INVALID_ENDPOINT_COUNT' ) ).toBe( true );

		const finishInside = validateTrackMap( pointToPointMap( {
			cells: [
				[ 0, 0, 'track-straight', 0 ],
				[ 0, 1, 'track-finish', 0 ],
				[ 0, 2, 'track-straight', 0 ],
				[ 0, 3, 'track-straight', 0 ],
			],
			checkpoints: [],
		} ) );
		expect( finishInside.errors.some( ( error ) => error.code === 'FINISH_NOT_ENDPOINT' ) ).toBe( true );
	} );

	it( 'requires optional checkpoints to stay inside the route and in travel order', () => {
		const endpoint = validateTrackMap( pointToPointMap( {
			checkpoints: [ { gx: 0, gz: 0, orient: 0 } ],
		} ) );
		expect( endpoint.errors.some( ( error ) => error.code === 'CHECKPOINT_AT_ENDPOINT' ) ).toBe( true );

		const reversed = validateTrackMap( pointToPointMap( {
			checkpoints: [
				{ gx: 0, gz: 2, orient: 0 },
				{ gx: 0, gz: 1, orient: 0 },
			],
		} ) );
		expect( reversed.errors.some( ( error ) => error.code === 'CHECKPOINT_OUT_OF_ORDER' ) ).toBe( true );
	} );
} );
