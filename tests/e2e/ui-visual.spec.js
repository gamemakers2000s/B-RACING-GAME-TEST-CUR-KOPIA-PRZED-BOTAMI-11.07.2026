import { test, expect } from '../helpers/test.js';
import { GamePage } from '../helpers/GamePage.js';

const VIEWPORT = { width: 1672, height: 943 };

async function stabilizeUi( page, viewport = VIEWPORT ) {
	await page.setViewportSize( viewport );
	await page.evaluate( () => document.fonts.ready );
	await page.addStyleTag( {
		content: `
			#editor-link,
			.perf-overlay,
			.lap-reset,
			.control-hint { display: none !important; }
			body > canvas { visibility: hidden !important; }
			.lobby__backdrop { backdrop-filter: none !important; }
			* { caret-color: transparent !important; }
		`,
	} );
}

async function freezeGameLoop( page ) {
	await page.evaluate( () => {
		const app = window.__GAME_DEBUG__?._app;
		if ( app?._raf ) {
			window.cancelAnimationFrame( app._raf );
			app._raf = 0;
		}
	} );
}

async function expectGolden( page, name, target = page ) {
	await page.evaluate( () => new Promise( ( resolve ) => {
		window.requestAnimationFrame( () => window.requestAnimationFrame( resolve ) );
	} ) );
	await expect( target ).toHaveScreenshot( name, {
		animations: 'disabled',
		caret: 'hide',
		maxDiffPixelRatio: 0.015,
		timeout: 45_000,
	} );
}

async function freezeLobbyCanvases( page ) {
	await page.evaluate( () => {
		for ( const canvas of document.querySelectorAll( '.lobby-screen:not([hidden]) canvas' ) ) {
			const image = document.createElement( 'img' );
			for ( const attribute of canvas.attributes ) {
				if ( attribute.name !== 'width' && attribute.name !== 'height' ) {
					image.setAttribute( attribute.name, attribute.value );
				}
			}
			image.src = /** @type {HTMLCanvasElement} */ ( canvas ).toDataURL( 'image/png' );
			image.alt = '';
			image.style.width = `${ canvas.clientWidth }px`;
			image.style.height = `${ canvas.clientHeight }px`;
			canvas.replaceWith( image );
		}
	} );
}

test.describe( 'stable UI goldens', () => {
	test( 'race HUD with minimap', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( { query: { mode: 'race', opponents: '3', laps: '3' } } );
		await game.step( 240 );
		await stabilizeUi( page );
		await freezeGameLoop( page );
		await expect( page.getByTestId( 'minimap' ) ).toBeVisible();
		await expect( page.locator( '.minimap__bot' ) ).toHaveCount( 3 );
		await expectGolden( page, 'ui-race-hud-minimap.png' );
	} );

	test( 'lobby and track select', async ( { page } ) => {
		await page.addInitScript( () => localStorage.setItem( 'racing.settings.audioMuted', 'true' ) );
		const game = new GamePage( page );
		await game.open( { query: { test: '0' } } );
		await expect( page.getByTestId( 'lobby' ) ).toBeVisible();
		await stabilizeUi( page );
		await freezeGameLoop( page );
		await freezeLobbyCanvases( page );
		await expectGolden( page, 'ui-lobby.png' );

		await page.getByTestId( 'lobby-status-vehicle' ).click();
		await expect( page.getByTestId( 'vehicle-picker' ) ).toBeVisible();
		await expectGolden( page, 'ui-vehicle-picker.png' );
		await page.locator( '.vehicle-picker__close' ).click();

		await page.getByTestId( 'lobby-open-tracks' ).click();
		await expect( page.getByTestId( 'lobby-tracks' ) ).toBeVisible();
		await expect( page.locator( '.lobby-track-card' ) ).toHaveCount( 4 );
		await freezeLobbyCanvases( page );
		await expectGolden( page, 'ui-track-select.png' );
	} );

	test( 'compact lobby tabs', async ( { page } ) => {
		await page.addInitScript( () => localStorage.setItem( 'racing.settings.audioMuted', 'true' ) );
		const game = new GamePage( page );
		await game.open( { query: { test: '0' } } );
		await expect( page.getByTestId( 'lobby' ) ).toBeVisible();
		await stabilizeUi( page, { width: 812, height: 375 } );
		await freezeGameLoop( page );
		await freezeLobbyCanvases( page );
		await expectGolden( page, 'ui-lobby-compact-race.png' );

		await page.getByTestId( 'lobby-tab-garage' ).click();
		await expect( page.getByTestId( 'vehicle-picker' ) ).toBeVisible();
		await expectGolden( page, 'ui-lobby-compact-garage.png' );

		await page.getByTestId( 'lobby-tab-tracks' ).click();
		await expect( page.getByTestId( 'lobby-tracks' ) ).toBeVisible();
		await freezeLobbyCanvases( page );
		await expectGolden( page, 'ui-lobby-compact-tracks.png' );
	} );

	test( 'pause and settings modals', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( { query: { mode: 'race', opponents: '3' } } );
		await stabilizeUi( page );

		await page.getByTestId( 'pause-toggle' ).click();
		await expect( page.getByTestId( 'pause-menu' ) ).toBeVisible();
		await expectGolden( page, 'ui-pause.png', page.locator( '.pause-menu__panel' ) );
		await page.getByTestId( 'pause-resume' ).click();

		await page.getByTestId( 'settings-open' ).click();
		await expect( page.getByTestId( 'settings-menu' ) ).toHaveClass( /is-open/ );
		await expectGolden( page, 'ui-settings.png', page.locator( '.settings-menu__panel' ) );
	} );

	test( 'race results overlay', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( {
			query: { mode: 'race', opponents: '1', laps: '2', difficulty: 'medium' },
		} );
		await stabilizeUi( page );
		await game.step( 30 );
		await page.evaluate( () => window.__GAME_DEBUG__.completeRaceLapForTest() );
		await expect( page.getByTestId( 'race-results' ) ).toBeVisible();
		await expect( page.getByTestId( 'race-results-list' ) ).toContainText( 'YOU' );
		await expect( page.getByTestId( 'results-medal-earned' ) ).toContainText( 'MEDIUM' );
		await expectGolden(
			page,
			'ui-race-results.png',
			page.getByTestId( 'race-results' ).locator( '.race-results__panel' ),
		);
	} );

	test( 'sprint results overlay', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( { query: { track: 'sprint-straight', mode: 'solo' } } );
		await stabilizeUi( page );
		await page.evaluate( () => {
			const app = window.__GAME_DEBUG__._app;
			const track = app.trackNavigation;
			const before = track.sampleAtS( track.length - 0.5 );
			app.lapTimer.running = true;
			app.lapTimer.currentLapTime = 6.4;
			app.lapTimer.nextCheckpointIndex = app.lapTimer.checkpointGates.length;
			app.playerEntity.resetToPose( {
				position: [ before.position.x, 0.5, before.position.z ],
				angle: Math.atan2( before.tangent.x, before.tangent.z ),
			} );
		} );
		await game.step( 1 );
		await page.evaluate( () => {
			const app = window.__GAME_DEBUG__._app;
			const finish = app.trackNavigation.sampleAtS( app.trackNavigation.length );
			app.playerEntity.resetToPose( {
				position: [ finish.position.x, 0.5, finish.position.z ],
				angle: Math.atan2( finish.tangent.x, finish.tangent.z ),
			} );
		} );
		await game.step( 1 );
		await expect( page.getByTestId( 'sprint-results' ) ).toBeVisible();
		await expect( page.getByTestId( 'results-medal-earned' ) ).toContainText( 'BRONZE' );
		await expectGolden(
			page,
			'ui-sprint-results.png',
			page.getByTestId( 'sprint-results' ).locator( '.race-results__panel' ),
		);
	} );
} );
