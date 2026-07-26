import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import {
	GhostRecorder,
	captureVehiclePose,
	decodeGhostRecording,
	encodeGhostRecording,
	loadGhostRecording,
	saveGhostRecording,
} from '../../js/GhostRecorder.js';
import {
	estimatePoseMotionAtTime,
	limitPoseTravelSpeed,
	lerpPose,
	practiceResetTime,
	samplePoseAtTime,
	wrapPlayTime,
} from '../../js/GhostPlayer.js';

function pose( overrides ) {
	return {
		t: 0,
		x: 0,
		y: 0,
		z: 0,
		qx: 0,
		qy: 0,
		qz: 0,
		qw: 1,
		bodyX: 0,
		bodyZ: 0,
		...overrides,
	};
}

function installMemoryLocalStorage() {
	/** @type {Map<string, string>} */
	const store = new Map();
	const memoryStorage = {
		getItem( key ) {
			return store.has( key ) ? store.get( key ) : null;
		},
		setItem( key, value ) {
			store.set( String( key ), String( value ) );
		},
		removeItem( key ) {
			store.delete( key );
		},
	};
	Object.defineProperty( globalThis, 'localStorage', {
		configurable: true,
		value: memoryStorage,
	} );
}

describe( 'GhostRecorder encode/decode', () => {
	it( 'round-trips timed poses through delta encoding', () => {
		const poses = [
			pose( { t: 0, x: 1.5, y: 0.25, z: -2, qy: 0.1, qw: 0.995, bodyX: 0.02 } ),
			pose( { t: 0.1, x: 1.6, y: 0.25, z: -2.1, qy: 0.15, qw: 0.989, bodyX: 0.03 } ),
			pose( { t: 0.25, x: 1.8, y: 0.26, z: -2.3, qy: 0.2, qw: 0.98, bodyZ: -0.04 } ),
		];
		const recording = encodeGhostRecording( poses, { lapTime: 12.34 } );
		expect( recording ).toMatchObject( { v: 2, lapTime: 12.34 } );
		const decoded = decodeGhostRecording( recording );
		expect( decoded ).toHaveLength( 3 );
		for ( let i = 0; i < poses.length; i ++ ) {
			expect( decoded[ i ].t ).toBeCloseTo( poses[ i ].t, 3 );
			expect( decoded[ i ].x ).toBeCloseTo( poses[ i ].x, 2 );
			expect( decoded[ i ].y ).toBeCloseTo( poses[ i ].y, 2 );
			expect( decoded[ i ].z ).toBeCloseTo( poses[ i ].z, 2 );
			expect( decoded[ i ].qy ).toBeCloseTo( poses[ i ].qy, 2 );
			expect( decoded[ i ].bodyX ).toBeCloseTo( poses[ i ].bodyX, 2 );
			expect( decoded[ i ].bodyZ ).toBeCloseTo( poses[ i ].bodyZ, 2 );
		}
	} );

	it( 'returns null for empty poses and corrupt payloads', () => {
		expect( encodeGhostRecording( [], { lapTime: 1 } ) ).toBeNull();
		expect( decodeGhostRecording( null ) ).toBeNull();
		expect( decodeGhostRecording( { v: 1, a: [ 0, 0, 0, 0 ], d: [] } ) ).toBeNull();
		expect( decodeGhostRecording( { v: 2, a: [ 0, 0, 0 ], d: [] } ) ).toBeNull();
		expect( decodeGhostRecording( { v: 2, a: new Array( 10 ).fill( 0 ), d: [ 1 ] } ) ).toBeNull();
	} );

	it( 'captures vehicle quaternion and body lean', () => {
		const captured = captureVehiclePose( {
			container: {
				position: { x: 1, y: 2, z: 3 },
				quaternion: { x: 0, y: 0.7071, z: 0, w: 0.7071 },
			},
			bodyNode: { rotation: { x: 0.1, z: -0.2 } },
		}, 1.25 );
		expect( captured.t ).toBe( 1.25 );
		expect( captured.x ).toBe( 1 );
		expect( captured.qy ).toBeCloseTo( 0.7071, 3 );
		expect( captured.bodyX ).toBe( 0.1 );
		expect( captured.bodyZ ).toBe( -0.2 );
	} );

	it( 'begin(vehicle) anchors a t = 0 sample immediately', () => {
		const recorder = new GhostRecorder( { storageKey: 'racing.test.ghost.begin' } );
		const vehicle = {
			container: {
				position: { x: 9, y: 0.5, z: 4 },
				quaternion: { x: 0, y: 0, z: 0, w: 1 },
			},
			bodyNode: { rotation: { x: 0, z: 0 } },
		};
		recorder.begin( vehicle );
		expect( recorder.isActive() ).toBe( true );
		const saved = recorder.commit( 1 );
		const decoded = decodeGhostRecording( saved );
		expect( decoded ).toHaveLength( 1 );
		expect( decoded[ 0 ].t ).toBe( 0 );
		expect( decoded[ 0 ].x ).toBeCloseTo( 9, 2 );
	} );

	describe( 'localStorage persistence', () => {
		beforeEach( () => {
			installMemoryLocalStorage();
		} );

		afterEach( () => {
			Reflect.deleteProperty( globalThis, 'localStorage' );
		} );

		it( 'persists and loads from localStorage', () => {
			const key = 'racing.test.ghost.unit';
			localStorage.removeItem( key );
			expect( loadGhostRecording( key ) ).toBeNull();

			const recording = encodeGhostRecording(
				[ pose( { t: 0 } ), pose( { t: 0.5, x: 1 } ) ],
				{ lapTime: 2 },
			);
			saveGhostRecording( key, recording );
			expect( loadGhostRecording( key ) ).toEqual( recording );
			localStorage.removeItem( key );
		} );

		it( 'commits timed samples from the vehicle', () => {
			const key = 'racing.test.ghost.commit';
			localStorage.removeItem( key );
			const recorder = new GhostRecorder( { storageKey: key } );
			expect( recorder.commit( 1 ) ).toBeNull();

			recorder.begin();
			recorder.sample( {
				container: {
					position: { x: 2, y: 0.5, z: 3 },
					quaternion: { x: 0, y: 0, z: 0, w: 1 },
				},
				bodyNode: { rotation: { x: 0, z: 0 } },
			}, 0.016 );
			const saved = recorder.commit( 3.5, { splits: [ 1.1, 2.2, 3.5 ] } );
			expect( saved?.lapTime ).toBe( 3.5 );
			expect( saved?.splits ).toEqual( [ 1.1, 2.2, 3.5 ] );
			expect( loadGhostRecording( key ) ).toEqual( saved );
			expect( recorder.isActive() ).toBe( false );
			localStorage.removeItem( key );
		} );

		it( 'does not overwrite a faster stored ghost with a slower lap', () => {
			const key = 'racing.test.ghost.keep-best';
			localStorage.removeItem( key );
			const best = encodeGhostRecording(
				[ pose( { t: 0 } ), pose( { t: 1, x: 5 } ) ],
				{ lapTime: 10 },
			);
			expect( saveGhostRecording( key, best ) ).toBe( true );

			const recorder = new GhostRecorder( { storageKey: key } );
			recorder.begin();
			recorder.sample( {
				container: {
					position: { x: 1, y: 0, z: 0 },
					quaternion: { x: 0, y: 0, z: 0, w: 1 },
				},
				bodyNode: { rotation: { x: 0, z: 0 } },
			}, 0.5 );
			expect( recorder.commit( 12 ) ).toBeNull();
			expect( loadGhostRecording( key ) ).toEqual( best );

			recorder.begin();
			recorder.sample( {
				container: {
					position: { x: 2, y: 0, z: 0 },
					quaternion: { x: 0, y: 0, z: 0, w: 1 },
				},
				bodyNode: { rotation: { x: 0, z: 0 } },
			}, 0.5 );
			const faster = recorder.commit( 9 );
			expect( faster?.lapTime ).toBe( 9 );
			expect( loadGhostRecording( key ) ).toEqual( faster );
			localStorage.removeItem( key );
		} );
	} );
} );

describe( 'GhostPlayer sampling', () => {
	it( 'interpolates by absolute lap time, not frame index', () => {
		const poses = [
			pose( { t: 0, x: 0 } ),
			pose( { t: 1, x: 10 } ),
		];
		const mid = samplePoseAtTime( poses, 0.5 );
		expect( mid.x ).toBeCloseTo( 5, 5 );
		expect( mid.t ).toBeCloseTo( 0.5, 5 );

		expect( samplePoseAtTime( poses, -1 ) ).toBeNull();
		expect( samplePoseAtTime( [], 0 ) ).toBeNull();
		expect( samplePoseAtTime( poses, 10 ) ).toEqual( poses[ 1 ] );
	} );

	it( 'loops playhead so a non-PB lap does not freeze at the finish', () => {
		expect( wrapPlayTime( 1.25, 1 ) ).toBeCloseTo( 0.25, 5 );
		expect( wrapPlayTime( 2, 1 ) ).toBeCloseTo( 0, 5 );

		const poses = [
			pose( { t: 0, x: 0 } ),
			pose( { t: 1, x: 10 } ),
		];
		const looped = samplePoseAtTime( poses, 1.25, { loop: true } );
		expect( looped.x ).toBeCloseTo( 2.5, 5 );

		const clamped = samplePoseAtTime( poses, 1.25, { loop: false } );
		expect( clamped.x ).toBeCloseTo( 10, 5 );
	} );

	it( 'slerps quaternions across the short arc', () => {
		const a = pose( { t: 0, qw: 1 } );
		const b = pose( { t: 1, qy: 1, qw: 0 } );
		const mid = lerpPose( a, b, 0.5 );
		expect( mid.qy ).toBeCloseTo( Math.SQRT1_2, 5 );
		expect( mid.qw ).toBeCloseTo( Math.SQRT1_2, 5 );
	} );

	it( 'computes practice reset time with default 1s lead', () => {
		expect( practiceResetTime( 10 ) ).toBe( 9 );
		expect( practiceResetTime( 1.5 ) ).toBeCloseTo( 0.5 );
		expect( practiceResetTime( 1 ) ).toBeNull();
		expect( practiceResetTime( 0.9 ) ).toBeNull();
		expect( practiceResetTime( NaN ) ).toBeNull();
		expect( practiceResetTime( 10, 0.5 ) ).toBe( 9.5 );
		expect( practiceResetTime( 10, 0.7 ) ).toBeCloseTo( 9.3 );
	} );

	it( 'estimates local velocity and yaw rate around a practice reset pose', () => {
		const poses = [
			pose( { t: 0, x: -4, y: 0, z: 1, qw: 1 } ),
			pose( { t: 1, x: 2, y: 1, z: 9, qy: Math.SQRT1_2, qw: Math.SQRT1_2 } ),
			pose( { t: 2, x: 8, y: 2, z: 17, qy: 1, qw: 0 } ),
		];
		const motion = estimatePoseMotionAtTime( poses, 1, 0.1 );
		expect( motion.velocity.x ).toBeCloseTo( 6, 5 );
		expect( motion.velocity.y ).toBeCloseTo( 1, 5 );
		expect( motion.velocity.z ).toBeCloseTo( 8, 5 );
		expect( motion.yawRate ).toBeCloseTo( Math.PI / 2, 5 );
	} );

	it( 'uses a one-sided motion window near a recording endpoint', () => {
		const poses = [
			pose( { t: 0, z: 0 } ),
			pose( { t: 1, z: 10 } ),
		];
		const motion = estimatePoseMotionAtTime( poses, 1, 0.2 );
		expect( motion.velocity.z ).toBeCloseTo( 10, 5 );
		expect( motion.yawRate ).toBeCloseTo( 0, 5 );
		expect( estimatePoseMotionAtTime( [ poses[ 0 ] ], 0 ) ).toBeNull();
	} );

	it( 'limits only ghost pose jumps that exceed the physical playback speed', () => {
		const previous = pose( { t: 1, x: 0, z: 0 } );
		const normal = pose( { t: 1.1, x: 1, z: 0 } );
		const spike = pose( { t: 1.1, x: 4, z: 0 } );
		expect( limitPoseTravelSpeed( previous, normal, 0.1, 18.75 ) ).toEqual( normal );

		const limited = limitPoseTravelSpeed( previous, spike, 0.1, 18.75 );
		expect( limited.x ).toBeCloseTo( 1.875, 5 );
		expect( limited.t ).toBe( spike.t );
	} );
} );
