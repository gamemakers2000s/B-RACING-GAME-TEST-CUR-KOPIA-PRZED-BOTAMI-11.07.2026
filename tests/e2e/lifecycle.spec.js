import { test, expect } from '../helpers/test.js';
import { GamePage } from '../helpers/GamePage.js';
import { LISTENER_TRACKER_INIT } from '../helpers/listenerTracker.js';

test.describe( 'lifecycle', () => {
	test( 'pause and resume freeze and continue simulation', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await game.focusCanvas();

		await page.keyboard.down( 'ArrowUp' );
		await game.step( 30 );
		await page.keyboard.up( 'ArrowUp' );

		const before = await game.getState();
		await game.pause();
		await game.step( 60 );
		const paused = await game.getState();

		expect( paused.frame ).toBe( before.frame );
		expect( paused.vehicle.position[ 0 ] ).toBeCloseTo( before.vehicle.position[ 0 ], 3 );

		await game.resume();
		await game.step( 10 );
		const resumed = await game.getState();
		expect( resumed.frame ).toBeGreaterThan( before.frame );
	} );

	test( 'blur clears held keyboard input', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await game.focusCanvas();

		await page.keyboard.down( 'ArrowUp' );
		await game.step( 20 );

		await page.evaluate( () => {
			window.dispatchEvent( new Event( 'blur' ) );
		} );

		await game.step( 10 );
		const state = await game.getState();

		expect( state.input.throttle ).toBe( 0 );
		expect( state.input.steer ).toBe( 0 );

		await page.keyboard.up( 'ArrowUp' );
	} );

	test( 'visibility change does not corrupt state', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();

		await page.evaluate( () => {
			document.dispatchEvent( new Event( 'visibilitychange' ) );
		} );

		await game.step( 20 );
		const state = await game.getState();
		expect( Number.isFinite( state.vehicle.speed ) ).toBe( true );
	} );

	test( 'destroy and reboot leaves a single canvas', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();

		const beforeCount = await page.locator( 'body > canvas' ).count();
		expect( beforeCount ).toBe( 1 );

		await game.rebootGame();

		const afterCount = await page.locator( 'body > canvas' ).count();
		expect( afterCount ).toBe( 1 );

		await game.step( 5 );
		const state = await game.getState();
		expect( state.ready ).toBe( true );
	} );

	test( 'reboot preserves window listener counts', async ( { page } ) => {
		await page.addInitScript( LISTENER_TRACKER_INIT );

		const game = new GamePage( page );
		await game.open();

		const afterInit = await page.evaluate( () => window.__LISTENER_COUNTS__() );
		expect( afterInit.keydown ).toBeGreaterThan( 0 );
		expect( afterInit.keyup ).toBeGreaterThan( 0 );
		expect( afterInit.blur ).toBeGreaterThan( 0 );

		await game.rebootGame();

		const afterReboot = await page.evaluate( () => window.__LISTENER_COUNTS__() );
		expect( afterReboot ).toEqual( afterInit );
	} );

	test( 'repeated reboot keeps game responsive', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();

		await game.rebootGame();
		await game.rebootGame();
		await game.step( 10 );

		const state = await game.getState();
		expect( state.frame ).toBeGreaterThan( 0 );
	} );
} );
