import { describe, expect, it } from 'vitest';
import {
	captureSnapshot,
	roundNumber,
	roundValue,
	validateSerializableState,
} from '../../js/debug/DebugState.js';
import { storageKey } from '../../js/app/RuntimeMode.js';

describe( 'Debug state serialization', () => {
	const sampleState = {
		ready: true,
		mode: 'test',
		paused: false,
		frame: 60,
		simulationTime: 1,
		vehicle: {
			position: [ 1.23456789, 0.5, 2.3456789 ],
			velocity: [ 0, 0, 0 ],
			speed: 0,
			heading: 0,
			angularSpeed: 0,
			grounded: true,
			crashed: false,
		},
		input: {
			steer: 0,
			throttle: 1,
			brake: 0,
			reverse: 0,
			source: 'test',
		},
		lap: {
			number: 1,
			currentTime: 0,
			lastTime: 0,
			bestTime: 0,
		},
		rendering: {
			width: 1280,
			height: 720,
			pixelRatio: 1,
			drawCalls: 10,
			triangles: 1000,
		},
		errors: [],
	};

	it( 'rounds numeric values for snapshots', () => {
		const rounded = roundValue( sampleState );
		expect( rounded.vehicle.position[ 0 ] ).toBe( 1.2346 );
	} );

	it( 'validates JSON-serializable finite numbers', () => {
		const parsed = validateSerializableState( /** @type {any} */ ( sampleState ) );
		expect( parsed.frame ).toBe( 60 );
	} );

	it( 'rejects NaN values during validation', () => {
		expect( () => validateSerializableState( /** @type {any} */ ( {
			...sampleState,
			vehicle: { ...sampleState.vehicle, speed: NaN },
		} ) ) ).toThrow();
	} );

	it( 'roundNumber throws for NaN', () => {
		expect( () => roundNumber( NaN ) ).toThrow( TypeError );
	} );

	it( 'roundNumber throws for Infinity', () => {
		expect( () => roundNumber( Infinity ) ).toThrow( TypeError );
	} );

	it( 'captureSnapshot throws for NaN in raw state', () => {
		const app = createMockApp( { velX: NaN } );
		expect( () => captureSnapshot( /** @type {any} */ ( app ) ) ).toThrow();
	} );

	it( 'captureSnapshot throws for Infinity in raw state', () => {
		const app = createMockApp( { velX: Infinity } );
		expect( () => captureSnapshot( /** @type {any} */ ( app ) ) ).toThrow();
	} );
} );

describe( 'DriftMarks localStorage namespace', () => {
	const normalRuntime = { storageNamespace: 'racing.' };
	const testRuntime = { storageNamespace: 'racing.test.' };

	it( 'uses racing.driftMarks.* in normal mode', () => {
		expect( storageKey( normalRuntime, 'driftMarks.' ) + 'default' ).toBe( 'racing.driftMarks.default' );
	} );

	it( 'uses racing.test.driftMarks.* in test mode', () => {
		expect( storageKey( testRuntime, 'driftMarks.' ) + 'default' ).toBe( 'racing.test.driftMarks.default' );
	} );

	it( 'keeps test keys under racing.test.* prefix', () => {
		const key = storageKey( testRuntime, 'driftMarks.' ) + 'track-a';
		expect( key.startsWith( 'racing.test.' ) ).toBe( true );
	} );
} );

/**
 * @param {{ velX?: number }} overrides
 */
function createMockApp( overrides = {} ) {
	const velX = overrides.velX ?? 0;
	return {
		ready: true,
		runtime: { mode: 'test' },
		paused: false,
		clock: {
			getFrame: () => 0,
			getSimulationTime: () => 0,
		},
		vehicle: {
			spherePos: { x: 0, y: 0.5, z: 0 },
			sphereVel: { x: velX, y: 0, z: 0 },
			container: { rotation: { y: 0 }, quaternion: { setFromAxisAngle: () => {} } },
			angularSpeed: 0,
		},
		controls: {
			getLastLegacyInput: () => ( { x: 0, z: 0 } ),
			getNormalizedInput: () => ( {
				steer: 0,
				throttle: 0,
				brake: 0,
				reverse: 0,
				source: 'test',
			} ),
		},
		renderer: {
			domElement: { width: 1, height: 1 },
			getPixelRatio: () => 1,
			info: { render: { calls: 0, triangles: 0 } },
		},
		lapTimer: {
			lap: 1,
			currentLapTime: 0,
			lastLap: null,
			bestLap: null,
		},
		errors: { getErrors: () => [] },
	};
}
