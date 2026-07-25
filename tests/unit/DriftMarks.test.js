import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DriftMarks } from '../../js/DriftMarks.js';

function makeWheel( x, z ) {
	const wheel = new THREE.Object3D();
	wheel.position.set( x, 0, z );
	return wheel;
}

function makeVehicle( x = 0, z = 0, { driftIntensity = 1.2, linearSpeed = 1 } = {} ) {
	const container = new THREE.Object3D();
	container.position.set( x, 0, z );
	const wheelBL = makeWheel( x - 0.2, z - 0.3 );
	const wheelBR = makeWheel( x + 0.2, z - 0.3 );
	container.add( wheelBL, wheelBR );
	container.updateMatrixWorld( true );
	return {
		container,
		wheelBL,
		wheelBR,
		driftIntensity,
		linearSpeed,
	};
}

describe( 'DriftMarks persistence', () => {
	afterEach( () => {
		vi.unstubAllGlobals();
	} );

	it( 'does not load or register pagehide persistence when disabled', () => {
		const getItem = vi.fn();
		const addEventListener = vi.fn();
		vi.stubGlobal( 'localStorage', {
			getItem,
			removeItem: vi.fn(),
			setItem: vi.fn(),
		} );
		vi.stubGlobal( 'window', { addEventListener } );

		new DriftMarks( new THREE.Scene(), 'default', {
			maxDriftSegments: 8,
			persistent: false,
		} );

		expect( getItem ).not.toHaveBeenCalled();
		expect( addEventListener ).not.toHaveBeenCalled();
	} );

	it( 'keeps normal-play persistence enabled by default', () => {
		const getItem = vi.fn( () => JSON.stringify( { v: 1, t: [ [], [] ] } ) );
		const addEventListener = vi.fn();
		vi.stubGlobal( 'localStorage', {
			getItem,
			removeItem: vi.fn(),
			setItem: vi.fn(),
		} );
		vi.stubGlobal( 'window', { addEventListener } );

		new DriftMarks( new THREE.Scene(), 'default', { maxDriftSegments: 8 } );

		expect( getItem ).toHaveBeenCalledWith( 'racing.driftMarks.default' );
		expect( addEventListener ).toHaveBeenCalledWith( 'pagehide', expect.any( Function ) );
	} );

	it( 'persists only the player pair when a bot also lays marks', () => {
		const setItem = vi.fn();
		vi.stubGlobal( 'localStorage', {
			getItem: vi.fn( () => null ),
			removeItem: vi.fn(),
			setItem,
		} );
		const pagehideListeners = [];
		vi.stubGlobal( 'window', {
			addEventListener: ( type, fn ) => {
				if ( type === 'pagehide' ) pagehideListeners.push( fn );
			},
		} );

		const marks = new DriftMarks( new THREE.Scene(), 'default', { maxDriftSegments: 64 } );
		marks.syncVehicles( [ 0, 1001 ] );

		const player = makeVehicle( 0, 0 );
		const bot = makeVehicle( 2, 0 );
		marks.update( 0.016, player, 0 );
		player.container.position.z += 0.5;
		player.wheelBL.position.z += 0.5;
		player.wheelBR.position.z += 0.5;
		player.container.updateMatrixWorld( true );
		marks.update( 0.016, player, 0 );

		marks.update( 0.016, bot, 1001 );
		bot.container.position.z += 0.5;
		bot.wheelBL.position.z += 0.5;
		bot.wheelBR.position.z += 0.5;
		bot.container.updateMatrixWorld( true );
		marks.update( 0.016, bot, 1001 );

		expect( marks.pairs.has( 1001 ) ).toBe( true );
		expect( marks.pairs.get( 1001 ).left.dirty ).toBe( true );

		for ( const fn of pagehideListeners ) fn();

		expect( setItem ).toHaveBeenCalledTimes( 1 );
		const saved = JSON.parse( setItem.mock.calls[ 0 ][ 1 ] );
		expect( saved.v ).toBe( 1 );
		expect( Array.isArray( saved.t ) ).toBe( true );
		expect( saved.t ).toHaveLength( 2 );
		// Player wrote segments; bot dirtiness must not add a third trail blob.
		expect( saved.t.some( ( strokes ) => strokes.length > 0 ) ).toBe( true );
	} );

	it( 'removes bot trail pairs on syncVehicles without touching player', () => {
		vi.stubGlobal( 'localStorage', {
			getItem: vi.fn( () => null ),
			removeItem: vi.fn(),
			setItem: vi.fn(),
		} );
		vi.stubGlobal( 'window', { addEventListener: vi.fn() } );

		const scene = new THREE.Scene();
		const marks = new DriftMarks( scene, 'default', {
			maxDriftSegments: 32,
			persistent: false,
		} );
		marks.syncVehicles( [ 0, 1001 ] );
		expect( marks.pairs.has( 1001 ) ).toBe( true );
		const botMeshCount = scene.children.length;

		marks.syncVehicles( [ 0 ] );
		expect( marks.pairs.has( 1001 ) ).toBe( false );
		expect( marks.pairs.has( 0 ) ).toBe( true );
		expect( scene.children.length ).toBeLessThan( botMeshCount );
	} );
} );
