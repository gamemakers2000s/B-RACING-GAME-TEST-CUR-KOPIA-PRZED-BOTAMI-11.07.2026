import { test, expect } from '../helpers/test.js';
import { GamePage } from '../helpers/GamePage.js';

const GHOST_KEY = 'racing.test.ghost.default';
const BEST_KEY = 'racing.test.bestLap.default';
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

/**
 * Two-second PB moving at 10 world units/s along the finish straight (+Z).
 * An optional final speed spike models a PB corrupted by an older turbo reset.
 * @param {number} [finalSpeed]
 */
function buildPracticeResetGhostPayload( finalSpeed = 10 ) {
	const sampleCount = 120;
	const x = 3.74625;
	const y = 0;
	const startZ = - 13.25375;
	const speed = 10;
	const resetTime = 1.2;
	const a = [
		0,
		Math.round( x * 1000 ),
		Math.round( y * 1000 ),
		Math.round( startZ * 1000 ),
		0, 0, 0, 10000, 0, 0,
	];
	const d = [];
	let prevTime = a[ 0 ];
	let prevZ = a[ 3 ];
	for ( let i = 1; i <= sampleCount; i ++ ) {
		const sampleTime = i / 60;
		const time = Math.round( sampleTime * 10000 );
		const normalTime = Math.min( sampleTime, resetTime );
		const finalTime = Math.max( 0, sampleTime - resetTime );
		const z = Math.round( ( startZ + speed * normalTime + finalSpeed * finalTime ) * 1000 );
		d.push(
			time - prevTime,
			0,
			0,
			z - prevZ,
			0, 0, 0, 0, 0, 0,
		);
		prevTime = time;
		prevZ = z;
	}
	return JSON.stringify( {
		v: 2,
		lapTime: 2,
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

		await page.waitForLoadState( 'networkidle' );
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

	test( 'caps an implausible stored speed spike during lap-synced playback', async ( { page } ) => {
		await page.addInitScript( ( { key, payload } ) => {
			localStorage.setItem( key, payload );
		}, { key: GHOST_KEY, payload: buildPracticeResetGhostPayload( 40 ) } );

		const game = new GamePage( page );
		await game.open();
		await game.setInput( FULL_THROTTLE );
		await game.step( 72 );

		let ghost = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		const beforeSpikeZ = ghost.position.z;
		await game.step( 6 );
		ghost = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );

		const travelled = ghost.position.z - beforeSpikeZ;
		expect( travelled ).toBeGreaterThan( 1.5 );
		expect( travelled ).toBeLessThan( 2 );
		expect( ghost.playTime ).toBeCloseTo( 1.3, 2 );
	} );

	test( 'practice reset restores PB pose, lap time, and rolling pace without turbo', async ( { page } ) => {
		await page.addInitScript( ( { ghostKey, bestKey, leadKey, payload } ) => {
			localStorage.setItem( ghostKey, payload );
			localStorage.setItem( bestKey, '2' );
			localStorage.setItem( leadKey, '0.8' );
		}, {
			ghostKey: GHOST_KEY,
			bestKey: BEST_KEY,
			leadKey: 'racing.test.settings.practiceResetLead',
			payload: buildPracticeResetGhostPayload( 40 ),
		} );

		const game = new GamePage( page );
		await game.open();
		await game.setInput( FULL_THROTTLE );

		await page.keyboard.down( 'r' );
		await game.step( 1 );
		await page.keyboard.up( 'r' );

		let state = await game.getState();
		let ghost = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		expect( state.lap.currentTime ).toBe( 0 );
		expect( state.vehicle.speed ).toBeLessThan( 0.1 );
		expect( ghost.visible ).toBe( false );
		expect( ghost.recorderActive ).toBe( false );
		const timerText = await page.evaluate( () => ( {
			current: document.querySelector( '#lap-timer .current' )?.textContent,
			best: document.querySelector( '#lap-timer .best' )?.textContent,
		} ) );
		expect( timerText.current ).toBe( '0:00.00' );
		expect( timerText.best ).toBe( '0:02.00' );
		await expect( page.getByTestId( 'practice-reset-countdown-digit' ) ).toHaveText( '3' );

		await game.step( 30 );
		state = await game.getState();
		ghost = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		expect( state.lap.currentTime ).toBe( 0 );
		expect( state.vehicle.speed ).toBeLessThan( 0.1 );
		expect( ghost.visible ).toBe( false );
		await expect( page.getByTestId( 'practice-reset-countdown-digit' ) ).toHaveText( '2' );

		await game.step( 30 );
		state = await game.getState();
		expect( state.lap.currentTime ).toBe( 0 );
		await expect( page.getByTestId( 'practice-reset-countdown-digit' ) ).toHaveText( '1' );

		await game.step( 30 );
		state = await game.getState();
		ghost = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		expect( state.lap.currentTime ).toBeCloseTo( 1.2, 3 );
		expect( ghost.playTime ).toBeCloseTo( state.lap.currentTime, 3 );
		expect( ghost.visible ).toBe( true );
		expect( ghost.recorderActive ).toBe( true );
		expect( state.vehicle.position[ 2 ] ).toBeCloseTo( ghost.position.z, 0 );
		expect( state.vehicle.speed ).toBeGreaterThan( 15 );
		expect( state.vehicle.speed ).toBeLessThan( 21 );
		await expect( page.getByTestId( 'practice-reset-countdown' ) ).not.toHaveClass( /is-visible/ );

		await game.step( 7 );
		state = await game.getState();
		ghost = await page.evaluate( () => window.__GAME_DEBUG__.getGhostInfo() );
		expect( Math.abs( state.vehicle.position[ 2 ] - ghost.position.z ) ).toBeLessThan( 1 );

		await game.step( 10 );
		state = await game.getState();
		expect( state.lap.number ).toBe( 2 );
		expect( state.lap.lastTime ).toBeGreaterThan( 1.2 );
		expect( state.lap.lastTime ).toBeLessThan( 2 );
		expect( await page.getByTestId( 'lap-toast' ).count() ).toBe( 0 );
	} );
} );
