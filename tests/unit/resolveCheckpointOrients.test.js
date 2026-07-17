import { describe, expect, it } from 'vitest';
import { TRACK_CELLS } from '../../js/Track.js';
import {
	orientFromDelta,
	resolveCheckpointOrients,
	walkTrackLoop,
} from '../../js/maps/resolveCheckpointOrients.js';
import { canCompleteLap } from '../../js/LapTimer.js';

describe( 'resolveCheckpointOrients', () => {
	it( 'maps unit steps to godot orients', () => {
		expect( orientFromDelta( 0, 1 ) ).toBe( 0 );
		expect( orientFromDelta( 0, - 1 ) ).toBe( 10 );
		expect( orientFromDelta( 1, 0 ) ).toBe( 16 );
		expect( orientFromDelta( - 1, 0 ) ).toBe( 22 );
	} );

	it( 'walks the default track as a closed loop from finish', () => {
		const { path, closed } = walkTrackLoop( TRACK_CELLS );
		expect( closed ).toBe( true );
		expect( path[ 0 ] ).toEqual( { gx: 0, gz: 0 } );
		expect( path.length ).toBe( TRACK_CELLS.length );
	} );

	it( 'flips CP at (-2,-3) from mesh orient 22 to race forward 16', () => {
		const resolved = resolveCheckpointOrients( TRACK_CELLS, [
			{ gx: - 2, gz: 1, orient: 10 },
			{ gx: - 2, gz: - 3, orient: 22 },
		] );
		expect( resolved[ 0 ] ).toEqual( { gx: - 2, gz: 1, orient: 10 } );
		expect( resolved[ 1 ] ).toEqual( { gx: - 2, gz: - 3, orient: 16 } );
	} );

	it( 'keeps stored orient when checkpoint is off the loop', () => {
		const resolved = resolveCheckpointOrients( TRACK_CELLS, [
			{ gx: 99, gz: 99, orient: 22 },
		] );
		expect( resolved[ 0 ].orient ).toBe( 22 );
	} );
} );

describe( 'canCompleteLap with resolved checkpoints', () => {
	it( 'still requires every checkpoint before finish', () => {
		const cps = resolveCheckpointOrients( TRACK_CELLS, [
			{ gx: - 2, gz: 1, orient: 10 },
			{ gx: - 2, gz: - 3, orient: 22 },
		] );
		expect( cps ).toHaveLength( 2 );
		expect( canCompleteLap( true, 0, cps.length, 0, 0 ) ).toBe( false );
		expect( canCompleteLap( true, 1, cps.length, 0, 0 ) ).toBe( false );
		expect( canCompleteLap( true, 2, cps.length, 0, 0 ) ).toBe( true );
	} );
} );
