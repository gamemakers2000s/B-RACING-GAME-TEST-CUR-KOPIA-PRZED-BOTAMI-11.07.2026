import { describe, expect, it } from 'vitest';
import {
	buildTrackGateGeometries,
	createTrackGateGeometry,
	TRACK_GATE_CELL_SIZE,
	TRACK_GATE_HALF_WIDTH,
} from '../../js/maps/TrackGateGeometry.js';

describe( 'track gate geometry', () => {
	it( 'builds a gate with the same center and axes used by lap timing', () => {
		const gate = createTrackGateGeometry( { gx: 2, gz: 3, orient: 16 } );
		expect( gate.center ).toEqual( {
			x: 2.5 * TRACK_GATE_CELL_SIZE,
			y: 0,
			z: 3.5 * TRACK_GATE_CELL_SIZE,
		} );
		expect( gate.forward.x ).toBeCloseTo( 1 );
		expect( gate.forward.z ).toBeCloseTo( 0 );
		expect( gate.right.x ).toBeCloseTo( 0 );
		expect( gate.right.z ).toBeCloseTo( - 1 );
		expect( gate.halfWidth ).toBe( TRACK_GATE_HALF_WIDTH );
		expect( gate.halfWidth ).toBe( TRACK_GATE_CELL_SIZE * 0.5 );
	} );

	it( 'preserves authored directions for an open point-to-point track', () => {
		const checkpoints = [ { gx: 1, gz: 0, orient: 22 } ];
		const gates = buildTrackGateGeometries( [], checkpoints, { closed: false } );
		expect( gates ).toHaveLength( 1 );
		expect( gates[ 0 ].orient ).toBe( 22 );
		expect( gates[ 0 ].forward.x ).toBeCloseTo( - 1 );
	} );
} );
