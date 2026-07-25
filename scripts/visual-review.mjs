// Deterministic visual review of the shipped UI states. Every screenshot is
// taken only after the screen/overlay contract has been asserted.
/* global document, innerHeight, innerWidth, window */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

process.env.VITE_HTTPS = '0';
const { createServer } = await import( 'vite' );

const SHOT_DIR = 'test-results/screenshots';
const PRIMARY_VIEWPORT = { width: 1672, height: 943 };
mkdirSync( SHOT_DIR, { recursive: true } );

const server = await createServer( {
	server: { host: '127.0.0.1', port: 4173, strictPort: true },
} );
await server.listen();
const browser = await chromium.launch( {
	args: [ '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ],
} );

async function preparePage( viewport = PRIMARY_VIEWPORT ) {
	const page = await browser.newPage( { viewport } );
	await page.addInitScript( () => {
		localStorage.setItem( 'racing.settings.audioMuted', 'true' );
	} );
	return page;
}

async function openGame( page, query ) {
	await page.goto( `http://127.0.0.1:4173/?${ query }`, { waitUntil: 'domcontentloaded' } );
	await page.waitForFunction( () => window.__GAME_READY__ === true, { timeout: 120_000 } );
	await page.evaluate( () => document.fonts.ready );
	await page.addStyleTag( {
		content: `
			#editor-link,
			.perf-overlay,
			.debug-reset-best,
			.lap-reset,
			.control-hint { display: none !important; }
		`,
	} );
}

async function shot( page, name ) {
	const path = join( SHOT_DIR, `${ name }.png` );
	await page.screenshot( { path, animations: 'disabled' } );
	console.log( `saved ${ path }` );
}

async function assertHudGeometry( page ) {
	const geometry = await page.evaluate( () => {
		const rect = ( selector ) => document.querySelector( selector )?.getBoundingClientRect();
		const raceHud = rect( '[data-testid="race-hud"]' );
		const timer = rect( '#lap-timer' );
		const speedometer = rect( '[data-testid="speedometer"]' );
		const controls = rect( '[data-testid="hud-controls"]' );
		const targets = [ ...document.querySelectorAll( '#hud-controls button' ) ]
			.map( ( button ) => button.getBoundingClientRect() );
		return {
			raceHud: raceHud && { bottom: raceHud.bottom },
			timer: timer && { top: timer.top },
			speedometer: speedometer && {
				left: speedometer.left,
				top: speedometer.top,
				right: speedometer.right,
				bottom: speedometer.bottom,
			},
			controls: controls && { bottom: controls.bottom },
			targets: targets.map( ( target ) => ( { width: target.width, height: target.height } ) ),
			viewport: { width: innerWidth, height: innerHeight },
		};
	} );
	if ( ! geometry.raceHud || ! geometry.timer || ! geometry.speedometer || ! geometry.controls ) {
		throw new Error( 'HUD geometry contract: required UI element is missing.' );
	}
	if ( geometry.raceHud.bottom + 12 > geometry.timer.top ) {
		throw new Error( 'HUD geometry contract: race HUD overlaps lap timer.' );
	}
	if ( geometry.speedometer.top < geometry.controls.bottom ) {
		throw new Error( 'HUD geometry contract: speedometer overlaps the control cluster.' );
	}
	if (
		geometry.speedometer.left < 0 ||
		geometry.speedometer.right > geometry.viewport.width ||
		geometry.speedometer.bottom > geometry.viewport.height
	) {
		throw new Error( 'HUD geometry contract: speedometer leaves the viewport.' );
	}
	if ( geometry.targets.some( ( target ) => target.width < 44 || target.height < 44 ) ) {
		throw new Error( 'HUD geometry contract: control target is smaller than 44px.' );
	}
}

async function finishSoloSprint( page ) {
	await page.evaluate( () => {
		const app = window.__GAME_DEBUG__._app;
		const track = app.trackNavigation;
		const before = track.sampleAtS( track.length - 0.5 );
		app.lapTimer.running = true;
		app.lapTimer.currentLapTime = 9.5;
		app.lapTimer.nextCheckpointIndex = app.lapTimer.checkpointGates.length;
		app.playerEntity.resetToPose( {
			position: [ before.position.x, 0.5, before.position.z ],
			angle: Math.atan2( before.tangent.x, before.tangent.z ),
		} );
		window.__GAME_DEBUG__.step( 1 );
		const finish = track.sampleAtS( track.length );
		app.playerEntity.resetToPose( {
			position: [ finish.position.x, 0.5, finish.position.z ],
			angle: Math.atan2( finish.tangent.x, finish.tangent.z ),
		} );
		window.__GAME_DEBUG__.step( 1 );
	} );
	await page.getByTestId( 'sprint-results' ).waitFor( { state: 'visible' } );
}

try {
	const lobby = await preparePage();
	await openGame( lobby, 'test=0' );
	await lobby.getByTestId( 'lobby' ).waitFor( { state: 'visible' } );
	await lobby.getByTestId( 'lobby-vehicle-preview' ).waitFor( { state: 'visible' } );
	await shot( lobby, 'visual-lobby-setup' );

	await lobby.getByTestId( 'lobby-open-tracks' ).click();
	await lobby.getByTestId( 'lobby-tracks' ).waitFor( { state: 'visible' } );
	await lobby.locator( '.lobby-track-card' ).first().waitFor( { state: 'visible' } );
	await shot( lobby, 'visual-track-select' );

	await lobby.setViewportSize( { width: 1280, height: 720 } );
	await lobby.getByTestId( 'lobby-back-to-setup' ).click();
	await lobby.getByTestId( 'lobby-setup' ).waitFor( { state: 'visible' } );
	await shot( lobby, 'visual-lobby-setup-1280' );
	await lobby.close();

	const race = await preparePage();
	await openGame( race, 'test=1&debug=1&mode=race&laps=3&opponents=3&botDifficulty=medium' );
	await race.getByTestId( 'race-hud' ).waitFor( { state: 'visible' } );
	await race.evaluate( () => {
		window.__GAME_DEBUG__.setInput( {
			steer: 0,
			throttle: 1,
			brake: 0,
			reverse: 0,
			restartPressed: false,
			pausePressed: false,
			source: 'test',
		} );
		window.__GAME_DEBUG__.step( 300 );
		window.__GAME_DEBUG__.clearInput();
	} );
	await assertHudGeometry( race );
	await shot( race, 'visual-race-hud-circuit' );

	await race.getByTestId( 'pause-toggle' ).click();
	await race.getByTestId( 'pause-menu' ).waitFor( { state: 'visible' } );
	await shot( race, 'visual-pause-menu' );
	await race.getByTestId( 'pause-resume' ).click();
	await race.getByTestId( 'settings-open' ).click();
	await race.getByTestId( 'settings-menu' ).waitFor( { state: 'visible' } );
	await shot( race, 'visual-settings' );
	await race.getByTestId( 'settings-close' ).click();

	await race.evaluate( () => window.__GAME_DEBUG__.completeRaceLapForTest() );
	await race.getByTestId( 'race-results' ).waitFor( { state: 'visible' } );
	await shot( race, 'visual-race-results' );
	await race.close();

	const sprint = await preparePage();
	await openGame( sprint, 'test=1&debug=1&track=sprint-straight&mode=race&opponents=1' );
	await sprint.getByTestId( 'race-hud' ).waitFor( { state: 'visible' } );
	await sprint.getByTestId( 'race-lap' ).waitFor( { state: 'visible' } );
	await assertHudGeometry( sprint );
	await shot( sprint, 'visual-race-hud-sprint' );
	await sprint.close();

	const sprintResult = await preparePage();
	await openGame( sprintResult, 'test=1&debug=1&track=sprint-straight&mode=solo' );
	await finishSoloSprint( sprintResult );
	await shot( sprintResult, 'visual-sprint-results' );
	await sprintResult.close();

	const mobile = await preparePage( { width: 812, height: 375 } );
	await openGame( mobile, 'test=0' );
	await mobile.getByTestId( 'lobby' ).waitFor( { state: 'visible' } );
	await mobile.getByTestId( 'lobby-quick-race' ).scrollIntoViewIfNeeded();
	await mobile.getByTestId( 'lobby-quick-race' ).waitFor( { state: 'visible' } );
	await shot( mobile, 'visual-lobby-mobile-landscape' );
	await mobile.close();
} finally {
	await browser.close();
	await server.close();
}
