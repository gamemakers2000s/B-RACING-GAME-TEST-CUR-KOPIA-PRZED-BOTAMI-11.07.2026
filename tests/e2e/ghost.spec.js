import { test, expect } from '../helpers/test.js';
import { GamePage } from '../helpers/GamePage.js';

const GHOST_KEY = 'racing.test.ghost.default';
const FULL_THROTTLE = {
	steer: 0,
	throttle: 1,
	brake: 0,
	reverse: 0,
	restartPressed: false,
	pausePressed: false,
	source: 'test',
};

/**
 * Timed ghost moving along +X for one second (v2 timestamped format).
 * Channels: t, x, y, z, qx, qy, qz, qw, bodyX, bodyZ
 */
function buildGhostPayload() {
	const a = [ 0, 0, 500, 0, 0, 0, 0, 10000, 0, 0 ];
	const d = [];
	for ( let i = 1; i <= 60; i ++ ) {
		d.push(
			Math.round( 10000 / 60 ), // dt ≈ 1/60 s
			50, // dx = 0.05 m
			0, 0, 0, 0, 0, 0, 0, 0,
		);
	}
	return JSON.stringify( {
		v: 2,
		lapTime: 1,
		a,
		d,
	} );
}

test.describe( 'ghost', () => {
	test( 'plays a stored best-lap ghost while the lap timer is running', async ( { page } ) => {
		await page.addInitScript( ( { key, payload } ) => {
			localStorage.setItem( key, payload );
		}, { key: GHOST_KEY, payload: buildGhostPayload() } );

		const game = new GamePage( page );
		await game.open();

		let info = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		expect( info.hasRecording ).toBe( true );
		expect( info.visible ).toBe( true );
		expect( info.name ).toBe( 'ghost-car' );
		expect( info.syncMode ).toBe( 'lap' );
		// Recording start pose (poses[0]), not forced spawn cold-start.
		expect( info.position.x ).toBeCloseTo( 0, 1 );

		await game.setInput( FULL_THROTTLE );
		await game.step( 30 );

		info = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		expect( info.visible ).toBe( true );
		expect( info.syncMode ).toBe( 'lap' );
		expect( info.position.x ).toBeGreaterThan( 0 );

		const xAfter30 = info.position.x;
		await game.step( 30 );
		info = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		expect( info.position.x ).toBeGreaterThan( xAfter30 );

		// Fixed-step test mode: 60 frames ≈ 1s → ghost should be near the recording end (~3.0).
		expect( info.position.x ).toBeCloseTo( 3.0, 0 );
		expect( info.playTime ).toBeCloseTo( 1, 1 );

		// Lap-synced: past the recording length the ghost clamps at the finish (does not free-loop).
		await game.step( 30 );
		info = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		expect( info.syncMode ).toBe( 'lap' );
		expect( info.playTime ).toBeGreaterThan( 1 );
		expect( info.position.x ).toBeCloseTo( 3.0, 0 );
	} );

	test( 'keeps the stored best ghost across page reload', async ( { page } ) => {
		await page.addInitScript( ( { key, payload } ) => {
			localStorage.setItem( key, payload );
		}, { key: GHOST_KEY, payload: buildGhostPayload() } );

		const game = new GamePage( page );
		await game.open();

		let info = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		expect( info.hasRecording ).toBe( true );
		expect( info.position.x ).toBeCloseTo( 0, 1 );

		const before = await page.evaluate( ( key ) => localStorage.getItem( key ), GHOST_KEY );
		expect( before ).toBeTruthy();

		await page.reload( { waitUntil: 'domcontentloaded' } );
		await game.waitUntilReady();

		info = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		expect( info.hasRecording ).toBe( true );
		expect( info.visible ).toBe( true );
		expect( info.position.x ).toBeCloseTo( 0, 1 );

		const after = await page.evaluate( ( key ) => localStorage.getItem( key ), GHOST_KEY );
		expect( after ).toBe( before );
	} );

	test( 're-activates the ghost recorder after resetBestLap while driving', async ( { page } ) => {
		await page.addInitScript( ( { key, payload } ) => {
			localStorage.setItem( key, payload );
		}, { key: GHOST_KEY, payload: buildGhostPayload() } );

		const game = new GamePage( page );
		await game.open();
		await game.setInput( FULL_THROTTLE );
		await game.step( 10 );

		await game.resetBestLap();
		let info = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		expect( info.hasRecording ).toBe( false );
		// Lap still running after reset — recorder must be re-begun immediately.
		expect( info.recorderActive ).toBe( true );

		await game.step( 5 );
		info = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		expect( info.recorderActive ).toBe( true );
	} );

	test( 'reboot keeps a single ghost car in the scene', async ( { page } ) => {
		await page.addInitScript( ( { key, payload } ) => {
			localStorage.setItem( key, payload );
		}, { key: GHOST_KEY, payload: buildGhostPayload() } );

		const game = new GamePage( page );
		await game.open();
		await game.rebootGame();
		await game.rebootGame();

		const count = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo().sceneCount );
		expect( count ).toBe( 1 );
	} );

	test( 'restart restores the ghost to recording start pose', async ( { page } ) => {
		await page.addInitScript( ( { key, payload } ) => {
			localStorage.setItem( key, payload );
		}, { key: GHOST_KEY, payload: buildGhostPayload() } );

		const game = new GamePage( page );
		await game.open();
		await game.setInput( FULL_THROTTLE );
		await game.step( 45 );
		await game.clearInput();
		await game.restart();

		const info = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		expect( info.visible ).toBe( true );
		expect( info.syncMode ).toBe( 'lap' );
		expect( info.playTime ).toBe( 0 );
		expect( info.position.x ).toBeCloseTo( 0, 1 );
	} );
} );
