import { join } from 'node:path';
import { test, expect } from '../helpers/test.js';
import { GamePage } from '../helpers/GamePage.js';
import { SCREENSHOT_DIR } from '../helpers/constants.js';

test.describe( 'lobby', () => {
	test( 'stays hidden during deterministic test boots', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();

		await expect( page.getByTestId( 'lobby' ) ).toBeHidden();
		expect( await page.evaluate( () => window.__GAME_DEBUG__.isLobbyOpen() ) ).toBe( false );
	} );

	test( 'opens at boot in normal play and Race starts the session', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( { query: { test: '0' } } );

		await expect( page.getByTestId( 'lobby' ) ).toBeVisible();
		await expect( page.getByTestId( 'lobby-start-race' ) ).toBeVisible();
		await page.screenshot( { path: join( SCREENSHOT_DIR, 'lobby-setup-desktop.png' ) } );

		await page.getByTestId( 'lobby-start-race' ).click();
		await expect( page.getByTestId( 'lobby' ) ).toBeHidden();
		await expect( page.getByTestId( 'race-hud' ) ).toBeVisible();
		expect(
			await page.evaluate( () => document.body.classList.contains( 'lobby-open' ) ),
		).toBe( false );
	} );

	test( 'Resume returns from the lobby to the paused session', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );

		await expect( page.getByTestId( 'lobby' ) ).toBeVisible();
		await expect( page.getByTestId( 'lobby-resume' ) ).toBeVisible();
		await page.getByTestId( 'lobby-resume' ).click();
		await expect( page.getByTestId( 'lobby' ) ).toBeHidden();

		// The simulation runs again after resuming.
		const before = await game.getState();
		await game.step( 1 );
		const after = await game.getState();
		expect( after.frame ).toBe( before.frame + 1 );
	} );

	test( 'track select lists library tracks with type badges and filters', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );

		await page.getByTestId( 'lobby-open-tracks' ).click();
		await expect( page.getByTestId( 'lobby-tracks' ) ).toBeVisible();
		await expect( page.locator( '.lobby-track-card' ) ).toHaveCount( 4 );
		await expect( page.getByTestId( 'lobby-track-type-default' ) ).toHaveText( 'Loop' );
		await expect( page.getByTestId( 'lobby-track-type-sprint-straight' ) ).toHaveText( 'Sprint' );

		await page.getByTestId( 'lobby-track-filter-point-to-point' ).click();
		await expect( page.locator( '.lobby-track-card' ) ).toHaveCount( 1 );
		await expect( page.getByTestId( 'lobby-track-card-sprint-straight' ) ).toBeVisible();

		await page.getByTestId( 'lobby-track-filter-circuit' ).click();
		await expect( page.locator( '.lobby-track-card' ) ).toHaveCount( 3 );

		await page.getByTestId( 'lobby-track-filter-all' ).click();
		await expect( page.locator( '.lobby-track-card' ) ).toHaveCount( 4 );

		// The details panel follows the selection.
		await page.getByTestId( 'lobby-track-card-sprint-straight' ).click();
		await expect( page.getByTestId( 'lobby-detail-name' ) ).toHaveText( 'Sprint Straight' );
		await expect( page.getByTestId( 'lobby-detail-type' ) ).toHaveText( 'Sprint (point-to-point)' );
		await page.screenshot( { path: join( SCREENSHOT_DIR, 'lobby-track-select.png' ) } );

		// Use Track on the already active track returns to the setup screen.
		await page.getByTestId( 'lobby-track-card-default' ).click();
		await page.getByTestId( 'lobby-use-track' ).click();
		await expect( page.getByTestId( 'lobby-tracks' ) ).toBeHidden();
		await expect( page.getByTestId( 'lobby-start-race' ) ).toBeVisible();
	} );

	test( 'point-to-point track disables laps with an explanatory note', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( { query: { track: 'sprint-straight' } } );
		await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );

		await expect( page.getByTestId( 'lobby-setup-track-type' ) ).toHaveText( 'SPRINT' );
		await expect( page.getByTestId( 'lobby-laps-2' ) ).toBeDisabled();
		await expect( page.getByTestId( 'lobby-laps-3' ) ).toBeDisabled();
		await expect( page.getByTestId( 'lobby-laps-5' ) ).toBeDisabled();
		const note = page.getByTestId( 'lobby-laps-note' );
		await expect( note ).toBeVisible();
		await expect( note ).toContainText( /finish/i );
	} );

	test( 'circuit track keeps laps selectable', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );

		await expect( page.getByTestId( 'lobby-setup-track-type' ) ).toHaveText( 'LOOP' );
		await expect( page.getByTestId( 'lobby-laps-5' ) ).toBeEnabled();
		await page.getByTestId( 'lobby-laps-5' ).click();
		expect(
			await page.evaluate( () => localStorage.getItem( 'racing.test.settings.raceLaps' ) ),
		).toBe( '5' );
	} );

	test( 'vehicle picker cycles and persists the selection', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );

		await expect( page.getByTestId( 'lobby-vehicle-name' ) ).toHaveText( 'Trail Truck Yellow' );
		await expect( page.getByTestId( 'lobby-vehicle-preview' ) ).toHaveAttribute(
			'src',
			/vehicle-truck-yellow\.webp$/,
		);
		await page.getByTestId( 'lobby-vehicle-next' ).click();
		await expect( page.getByTestId( 'lobby-vehicle-name' ) ).toHaveText( 'Trail Truck Green' );
		expect(
			await page.evaluate( () => localStorage.getItem( 'racing.test.settings.playerVehicle' ) ),
		).toBe( 'vehicle-truck-green' );

		await page.getByTestId( 'lobby-vehicle-prev' ).click();
		await expect( page.getByTestId( 'lobby-vehicle-name' ) ).toHaveText( 'Trail Truck Yellow' );
	} );

	test( 'desktop header exposes honest status and the grouped vehicle picker', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );

		await expect( page.getByTestId( 'lobby-status-rank' ) ).toHaveAttribute( 'aria-disabled', 'true' );
		await expect( page.getByTestId( 'lobby-status-rank' ) ).toContainText( 'Coming soon' );
		await expect( page.getByTestId( 'lobby-status-mode' ) ).toContainText( '·' );

		const opener = page.getByTestId( 'lobby-status-vehicle' );
		await opener.click();
		const picker = page.getByTestId( 'vehicle-picker' );
		await expect( picker ).toBeVisible();
		await expect( picker ).toHaveAttribute( 'role', 'dialog' );
		await expect( picker ).toHaveAttribute( 'aria-modal', 'true' );
		await expect( page.getByTestId( 'vehicle-family-trucks' ).locator( '.vehicle-card' ) ).toHaveCount( 4 );
		await expect( page.getByTestId( 'vehicle-family-street' ).locator( '.vehicle-card' ) ).toHaveCount( 25 );
		await expect( page.getByTestId( 'vehicle-family-formula' ).locator( '.vehicle-card' ) ).toHaveCount( 5 );
		await expect( page.getByTestId( 'vehicle-position' ) ).toHaveText( '1/34' );
		const playerDataGeometry = await page.evaluate( () => {
			const panel = document.querySelector( '.vehicle-picker__panel' ).getBoundingClientRect();
			const playerData = document.querySelector( '.vehicle-picker__data' ).getBoundingClientRect();
			return {
				inside: playerData.top >= panel.top && playerData.bottom <= panel.bottom,
				heightPositive: playerData.height > 0,
			};
		} );
		expect( playerDataGeometry ).toEqual( { inside: true, heightPositive: true } );

		await page.locator( '.vehicle-picker__close' ).focus();
		await page.keyboard.press( 'Shift+Tab' );
		await expect( page.getByTestId( 'reset-solo-record' ) ).toBeFocused();

		await page.getByTestId( 'vehicle-card-vehicle-f1-blue' ).click();
		await expect( picker ).toBeHidden();
		await expect( opener ).toBeFocused();
		await expect( page.getByTestId( 'lobby-status-vehicle-name' ) ).toHaveText( 'Formula Blue' );
		expect(
			await page.evaluate( () => localStorage.getItem( 'racing.test.settings.playerVehicle' ) ),
		).toBe( 'vehicle-f1-blue' );
	} );

	test( 'Garage reset confirmation clears only current-track Solo data', async ( { page } ) => {
		await page.addInitScript( () => {
			localStorage.setItem( 'racing.test.bestLap.default', '12.345' );
			localStorage.setItem(
				'racing.test.splits.default',
				JSON.stringify( { sectors: [ 4, 4, 4.345 ], cumulative: [ 4, 8, 12.345 ] } ),
			);
			localStorage.setItem(
				'racing.test.ghost.default',
				JSON.stringify( {
					v: 2,
					lapTime: 12.345,
					a: [ 0, 0, 500, 0, 0, 0, 0, 10000, 0, 0 ],
					d: [],
				} ),
			);
			localStorage.setItem( 'racing.test.bestLap.default1', '21.5' );
			localStorage.setItem( 'racing.test.settings.playerVehicle', 'vehicle-truck-green' );
			localStorage.setItem(
				'racing.test.raceMedals.v1.default',
				JSON.stringify( {
					v: 1,
					wins: { easy: true, medium: false, hard: false, expert: false },
				} ),
			);
		} );
		const game = new GamePage( page );
		await game.open();
		await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );
		await page.getByTestId( 'lobby-status-vehicle' ).click();

		const action = page.getByTestId( 'reset-solo-record' );
		await expect( action ).toBeVisible();
		await action.click();
		await expect( page.getByTestId( 'reset-solo-record-confirm' ) ).toBeVisible();
		await page.getByTestId( 'reset-solo-record-cancel' ).click();
		expect(
			await page.evaluate( () => localStorage.getItem( 'racing.test.bestLap.default' ) ),
		).toBe( '12.345' );

		await action.click();
		await page.getByTestId( 'reset-solo-record-confirm-button' ).click();
		await expect( page.getByTestId( 'reset-solo-record-status' ) )
			.toHaveText( 'Solo record reset for the current track.' );
		expect( await page.evaluate( () => ( {
			best: localStorage.getItem( 'racing.test.bestLap.default' ),
			splits: localStorage.getItem( 'racing.test.splits.default' ),
			ghost: localStorage.getItem( 'racing.test.ghost.default' ),
			otherTrack: localStorage.getItem( 'racing.test.bestLap.default1' ),
			vehicle: localStorage.getItem( 'racing.test.settings.playerVehicle' ),
			raceMedal: localStorage.getItem( 'racing.test.raceMedals.v1.default' ),
		} ) ) ).toEqual( {
			best: null,
			splits: null,
			ghost: null,
			otherTrack: '21.5',
			vehicle: 'vehicle-truck-green',
			raceMedal: JSON.stringify( {
				v: 1,
				wins: { easy: true, medium: false, hard: false, expert: false },
			} ),
		} );
		await expect( page.getByTestId( 'lobby-status-vehicle-name' ) )
			.toHaveText( 'Trail Truck Green' );
	} );

	test( 'track goals expose calibrated Solo targets for the whole library', async ( { page } ) => {
		const game = new GamePage( page );
		for ( const [ track, target ] of [
			[ 'default', '12.0s' ],
			[ 'default1', '19.2s' ],
			[ 'default2', '23.5s' ],
			[ 'sprint-straight', '6.5s' ],
		] ) {
			await game.open( { query: { track } } );
			await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );
			await expect( page.getByTestId( 'goal-solo-next' ) ).toContainText( target );
			await expect( page.getByTestId( 'track-goals' ) ).toBeVisible();
		}
	} );

	test( 'both Random track actions share the same behavior', async ( { page } ) => {
		const game = new GamePage( page );
		await page.addInitScript( () => { Math.random = () => 0; } );
		await game.open();
		await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );

		for ( const testId of [ 'lobby-random-track', 'lobby-random-track-detail' ] ) {
			await page.getByTestId( 'lobby-open-tracks' ).click();
			await expect( page.getByTestId( testId ) ).toBeVisible();
			await page.getByTestId( testId ).click();
			await expect( page.getByTestId( 'lobby-tracks' ) ).toBeHidden();
			await expect( page.getByTestId( 'lobby-setup' ) ).toBeVisible();
		}
	} );

	test( 'Quick race persists deterministic random settings and starts', async ( { page } ) => {
		const game = new GamePage( page );
		await page.addInitScript( () => { Math.random = () => 0; } );
		await game.open();
		await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );

		await page.getByTestId( 'lobby-quick-race' ).click();
		await expect( page.getByTestId( 'lobby' ) ).toBeHidden();
		await expect( page.getByTestId( 'race-hud' ) ).toBeVisible();
		expect( await page.evaluate( () => ( {
			mode: localStorage.getItem( 'racing.test.settings.gameMode' ),
			laps: localStorage.getItem( 'racing.test.settings.raceLaps' ),
			opponents: localStorage.getItem( 'racing.test.settings.botOpponents' ),
			difficulty: localStorage.getItem( 'racing.test.settings.botDifficulty' ),
		} ) ) ).toEqual( {
			mode: 'race',
			laps: '2',
			opponents: '1',
			difficulty: 'easy',
		} );
	} );

	test( 'track navigation preserves existing parameters', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( { query: { debug: '1', seed: '7788', mode: 'solo' } } );
		await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );
		await page.getByTestId( 'lobby-open-tracks' ).click();
		await page.getByTestId( 'lobby-track-card-default1' ).click();
		await page.getByTestId( 'lobby-use-track' ).click();
		await page.waitForURL( ( url ) => url.searchParams.get( 'track' ) === 'default1' );
		const params = new URL( page.url() ).searchParams;
		expect( params.get( 'test' ) ).toBe( '1' );
		expect( params.get( 'debug' ) ).toBe( '1' );
		expect( params.get( 'seed' ) ).toBe( '7788' );
		expect( params.get( 'mode' ) ).toBe( 'solo' );
	} );

	test( 'settings no longer exposes the race and vehicle tabs', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();

		await page.getByTestId( 'settings-open' ).click();
		await expect( page.getByTestId( 'settings-menu' ) ).toHaveClass( /is-open/ );
		expect( await page.getByTestId( 'settings-tab-race' ).count() ).toBe( 0 );
		expect( await page.getByTestId( 'settings-tab-vehicle' ).count() ).toBe( 0 );
		await expect( page.getByTestId( 'settings-tab-graphics' ) ).toHaveClass( /is-active/ );
	} );

	test( 'compact tab shell fits landscape and portrait without page scroll', async ( { page } ) => {
		await page.setViewportSize( { width: 812, height: 375 } );
		const game = new GamePage( page );
		await game.open( { query: { test: '0' } } );

		await expect( page.getByTestId( 'lobby' ) ).toBeVisible();
		await expect( page.getByTestId( 'lobby-tabs' ) ).toBeVisible();
		await expect( page.locator( '.lobby__chip:visible' ) ).toHaveCount( 4 );

		const geometry = await page.evaluate( () => {
			const header = document.querySelector( '.lobby__topbar' ).getBoundingClientRect();
			const tabs = document.querySelector( '.lobby-tabs' ).getBoundingClientRect();
			const body = document.querySelector( '.lobby__body' ).getBoundingClientRect();
			return {
				header: header.height,
				tabs: tabs.height,
				body: body.height,
				scrollWidth: document.documentElement.scrollWidth,
				clientWidth: document.documentElement.clientWidth,
				scrollHeight: document.documentElement.scrollHeight,
				clientHeight: document.documentElement.clientHeight,
			};
		} );
		expect( geometry.header ).toBe( 40 );
		expect( geometry.tabs ).toBe( 36 );
		expect( geometry.body ).toBeLessThanOrEqual( 267 );
		expect( geometry.scrollWidth ).toBeLessThanOrEqual( geometry.clientWidth );
		expect( geometry.scrollHeight ).toBeLessThanOrEqual( geometry.clientHeight );

		const panels = [
			[ 'lobby-tab-race', 'lobby-setup' ],
			[ 'lobby-tab-garage', 'vehicle-picker' ],
			[ 'lobby-tab-tracks', 'lobby-tracks' ],
		];
		for ( const [ tabId, panelId ] of panels ) {
			await page.getByTestId( tabId ).click();
			await expect( page.getByTestId( panelId ) ).toBeVisible();
			const fits = await page.evaluate( ( testId ) => {
				const body = document.querySelector( '.lobby__body' ).getBoundingClientRect();
				const panel = document.querySelector( `[data-testid="${ testId }"]` ).getBoundingClientRect();
				return {
					top: panel.top >= body.top - 1,
					bottom: panel.bottom <= body.bottom + 1,
					pageScroll: document.documentElement.scrollHeight <= innerHeight,
				};
			}, panelId );
			expect( fits ).toEqual( { top: true, bottom: true, pageScroll: true } );
		}

		await page.getByTestId( 'lobby-tab-race' ).focus();
		await page.keyboard.press( 'ArrowRight' );
		await expect( page.getByTestId( 'lobby-tab-garage' ) ).toHaveAttribute( 'aria-selected', 'true' );

		await page.setViewportSize( { width: 375, height: 667 } );
		await page.getByTestId( 'lobby-tab-race' ).click();
		await expect( page.getByTestId( 'lobby-start-race' ) ).toBeVisible();
		const portrait = await page.evaluate( () => {
			const cta = document.querySelector( '[data-testid="lobby-start-race"]' ).getBoundingClientRect();
			return {
				pageScroll: document.documentElement.scrollHeight <= innerHeight,
				ctaVisible: cta.top >= 0 && cta.bottom <= innerHeight,
			};
		} );
		expect( portrait ).toEqual( { pageScroll: true, ctaVisible: true } );
		await page.screenshot( { path: join( SCREENSHOT_DIR, 'lobby-mobile-portrait.png' ) } );

		await page.setViewportSize( { width: 812, height: 375 } );
		await page.getByTestId( 'lobby-tab-race' ).click();
		await page.screenshot( { path: join( SCREENSHOT_DIR, 'lobby-mobile-landscape.png' ) } );
	} );

	test( 'a qualified Medium win records one Race medal and updates the goal', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( {
			query: {
				mode: 'race',
				opponents: '1',
				laps: '2',
				botDifficulty: 'medium',
			},
		} );
		await page.evaluate( () => window.__GAME_DEBUG__.completeRaceLapForTest() );
		await expect( page.getByTestId( 'results-medal-earned' ) )
			.toHaveText( 'FIRST WIN ON MEDIUM' );
		expect(
			await page.evaluate( () => JSON.parse(
				localStorage.getItem( 'racing.test.raceMedals.v1.default' ),
			) ),
		).toEqual( {
			v: 1,
			wins: { easy: false, medium: true, hard: false, expert: false },
		} );

		await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );
		await expect( page.getByTestId( 'medal-badge-race-medium' ) ).toHaveClass( /is-earned/ );
		await expect( page.getByTestId( 'medal-badge-race-easy' ) ).toHaveClass( /is-locked/ );
		await expect( page.getByTestId( 'goal-race-next' ) ).toContainText( 'EASY' );
	} );
} );
