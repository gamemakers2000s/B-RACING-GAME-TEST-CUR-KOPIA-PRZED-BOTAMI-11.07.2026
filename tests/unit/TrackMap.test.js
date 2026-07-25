import { describe, expect, it } from 'vitest';
import { parseTrackMap, serializeTrackMap, isValidTrackId } from '../../js/maps/TrackMap.js';
import { formatDelta, deltaTone } from '../../js/ui/CheckpointToast.js';
import { canCompleteLap } from '../../js/LapTimer.js';

describe( 'TrackMap parseTrackMap', () => {
	it( 'accepts a valid map with checkpoints', () => {
		const map = parseTrackMap( {
			id: 'default',
			name: 'Default',
			cells: [ [ 0, 0, 'track-finish', 0 ], [ 0, 1, 'track-straight', 0 ] ],
			checkpoints: [ { gx: 0, gz: 1, orient: 0 } ],
		} );
		expect( map ).toMatchObject( {
			id: 'default',
			name: 'Default',
			layout: 'circuit',
			checkpoints: [ { gx: 0, gz: 1, orient: 0 } ],
		} );
		expect( map?.cells ).toHaveLength( 2 );
	} );

	it( 'rejects invalid ids and empty cells', () => {
		expect( parseTrackMap( { id: '../x', name: 'Bad', cells: [ [ 0, 0, 'track-finish', 0 ] ] } ) ).toBeNull();
		expect( parseTrackMap( { id: 'ok', name: 'Ok', cells: [] } ) ).toBeNull();
		expect( isValidTrackId( '__draft__' ) ).toBe( true );
		expect( isValidTrackId( 'default' ) ).toBe( true );
		expect( isValidTrackId( '../x' ) ).toBe( false );
	} );

	it( 'round-trips through serializeTrackMap', () => {
		const raw = {
			id: 'loop-a',
			name: 'Loop A',
			layout: 'point-to-point',
			cells: [ [ 0, 0, 'track-finish', 0 ] ],
			checkpoints: [ { gx: 1, gz: 0, orient: 16 } ],
		};
		const parsed = parseTrackMap( JSON.parse( serializeTrackMap( /** @type {any} */ ( raw ) ) ) );
		expect( parsed ).toEqual( {
			id: 'loop-a',
			name: 'Loop A',
			layout: 'point-to-point',
			cells: [ [ 0, 0, 'track-finish', 0 ] ],
			checkpoints: [ { gx: 1, gz: 0, orient: 16 } ],
		} );
	} );
} );

describe( 'checkpoint deltas', () => {
	it( 'formats signed deltas and tones', () => {
		expect( formatDelta( - 0.182 ) ).toBe( '-0.182' );
		expect( formatDelta( 0.12 ) ).toBe( '+0.120' );
		expect( formatDelta( null ) ).toBe( '—' );
		expect( deltaTone( - 0.01 ) ).toBe( 'better' );
		expect( deltaTone( 0.01 ) ).toBe( 'worse' );
		expect( deltaTone( 0 ) ).toBe( 'neutral' );
	} );
} );

describe( 'canCompleteLap checkpoint order', () => {
	it( 'requires all ordered checkpoints before finish', () => {
		expect( canCompleteLap( true, 0, 3, 0, 0 ) ).toBe( false );
		expect( canCompleteLap( true, 2, 3, 0, 0 ) ).toBe( false );
		expect( canCompleteLap( true, 3, 3, 0, 0 ) ).toBe( true );
	} );

	it( 'falls back to visit-all cells when checkpoints are unused', () => {
		expect( canCompleteLap( false, 0, 0, 2, 4 ) ).toBe( false );
		expect( canCompleteLap( false, 0, 0, 4, 4 ) ).toBe( true );
	} );
} );
