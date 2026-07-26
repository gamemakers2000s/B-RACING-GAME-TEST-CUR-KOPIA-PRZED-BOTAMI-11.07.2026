import { test, expect } from '../helpers/test.js';
import { GamePage } from '../helpers/GamePage.js';

test.describe( 'race and solo modes', () => {
	test( 'race mode shows HUD, nameplates, no ghost, and results after player laps', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( {
			query: {
				mode: 'race',
				opponents: '1',
				laps: '1',
				botDifficulty: 'expert',
				botExperiment: 'difficulty-v2',
			},
		} );

		await expect( page.getByTestId( 'race-hud' ) ).toBeVisible();
		await expect( page.getByTestId( 'race-nameplates' ) ).toBeVisible();
		await expect( page.getByTestId( 'lap-reset' ) ).toBeHidden();
		await expect( page.getByTestId( 'minimap' ) ).toBeVisible();
		await expect( page.locator( '.minimap__bot' ) ).toHaveCount( 1 );
		await expect( page.getByTestId( 'minimap-player' ) ).toBeVisible();
		await expect( page.locator( '.minimap__bot' ).first() ).toHaveAttribute( 'r', '2.88' );
		await expect( page.locator( '.minimap__player path' ) )
			.toHaveAttribute( 'd', 'M 0 -7.44 L 5.76 5.52 L 0 3.36 L -5.76 5.52 Z' );
		await expect( page.getByTestId( 'minimap-route' ) ).toHaveAttribute( 'd', / Z$/ );
		await expect( page.getByTestId( 'minimap-start' ) ).toHaveClass( /minimap__start--combined/ );
		await expect( page.getByTestId( 'minimap-finish' ) ).toHaveCount( 0 );
		await expect( page.getByTestId( 'debug-reset-best' ) ).toHaveCount( 0 );

		const raceState = await page.evaluate( () => window.__GAME_DEBUG__.getRaceState() );
		expect( raceState ).toEqual( expect.objectContaining( {
			mode: 'race',
			raceLaps: 1,
			ghostEnabled: false,
			opponents: 1,
			status: 'racing',
		} ) );

		await game.step( 30 );
		const finish = await page.evaluate( () => window.__GAME_DEBUG__.completeRaceLapForTest() );
		expect( finish?.finished ).toBe( true );
		await expect( page.getByTestId( 'race-results' ) ).toBeVisible();
		await expect( page.getByTestId( 'race-results-list' ) ).toContainText( 'YOU' );
	} );

	test( 'solo mode keeps time-trial UX without race overlays', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( {
			query: {
				mode: 'solo',
			},
		} );

		await expect( page.getByTestId( 'race-hud' ) ).toBeHidden();
		await expect( page.getByTestId( 'race-nameplates' ) ).toBeHidden();
		await expect( page.getByTestId( 'lap-reset' ) ).toBeVisible();
		await expect( page.getByTestId( 'minimap' ) ).toBeVisible();
		await expect( page.locator( '.minimap__bot' ) ).toHaveCount( 0 );

		const raceState = await page.evaluate( () => window.__GAME_DEBUG__.getRaceState() );
		expect( raceState ).toEqual( expect.objectContaining( {
			mode: 'solo',
			ghostEnabled: true,
			opponents: 0,
			status: null,
		} ) );
	} );

	test( 'point-to-point race is one sprint with open navigation and progress HUD', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( {
			query: {
				track: 'sprint-straight',
				mode: 'race',
				opponents: '1',
				laps: '3',
			},
		} );
		const raceState = await page.evaluate( () => window.__GAME_DEBUG__.getRaceState() );
		expect( raceState ).toEqual( expect.objectContaining( {
			mode: 'race',
			layout: 'point-to-point',
			raceLaps: 1,
			opponents: 1,
		} ) );
		const navigation = await page.evaluate( () => window.__GAME_DEBUG__.getTrackNavigation() );
		expect( navigation.closed ).toBe( false );
		await expect( page.getByTestId( 'race-lap' ) ).toContainText( 'SPRINT' );
		await expect( page.getByTestId( 'lap-reset' ) ).toBeHidden();
		await expect( page.getByTestId( 'minimap-route' ) ).not.toHaveAttribute( 'd', / Z$/ );
		await expect( page.getByTestId( 'minimap-start' ) ).toHaveCSS( 'fill', 'rgb(255, 207, 36)' );
		await expect( page.getByTestId( 'minimap-finish' ) ).toHaveCSS( 'fill', 'rgb(84, 221, 117)' );
		await expect( page.getByTestId( 'minimap-checkpoint' ) ).toHaveCount( 2 );
		await expect( page.getByTestId( 'minimap-checkpoint' ).first() )
			.toHaveCSS( 'stroke', 'rgb(255, 76, 93)' );
	} );

	test( 'minimap markers follow simulation and despawned bots disappear', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( {
			query: {
				mode: 'race',
				opponents: '2',
			},
		} );
		const firstBot = page.getByTestId( 'minimap-bot-1001' );
		await expect( page.locator( '.minimap__bot' ) ).toHaveCount( 2 );
		const before = await firstBot.evaluate( ( marker ) => (
			`${ marker.getAttribute( 'cx' ) },${ marker.getAttribute( 'cy' ) }`
		) );
		await game.step( 360 );
		const after = await firstBot.evaluate( ( marker ) => (
			`${ marker.getAttribute( 'cx' ) },${ marker.getAttribute( 'cy' ) }`
		) );
		expect( after ).not.toBe( before );

		await page.evaluate( () => {
			const app = window.__GAME_DEBUG__._app;
			app.vehicleRegistry.remove( 1002 );
			app._updateMinimap( 0, true );
		} );
		await expect( page.getByTestId( 'minimap-bot-1002' ) ).toHaveCount( 0 );
	} );

	test( 'minimap legend owns pause, Escape priority, and focus restoration', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( { query: { mode: 'race', opponents: '1' } } );
		const minimap = page.getByTestId( 'minimap' );

		await minimap.click();
		await expect( page.getByTestId( 'minimap-legend' ) ).toBeVisible();
		await expect( page.getByTestId( 'pause-menu' ) ).toBeHidden();
		const paused = await game.getState();
		expect( paused.paused ).toBe( true );
		await game.step( 12 );
		expect( ( await game.getState() ).frame ).toBe( paused.frame );

		await page.keyboard.press( 'Escape' );
		await expect( page.getByTestId( 'minimap-legend' ) ).toBeHidden();
		await expect( minimap ).toBeFocused();
		expect( ( await game.getState() ).paused ).toBe( false );

		await game.pause();
		await minimap.click();
		await page.getByTestId( 'minimap-legend-close' ).click();
		expect( ( await game.getState() ).paused ).toBe( true );
	} );

	test( 'HUD panels flow without collisions and all chrome stays in the viewport', async ( { page } ) => {
		const game = new GamePage( page );
		for ( const query of [
			{ mode: 'race', opponents: '5', laps: '3' },
			{ track: 'sprint-straight', mode: 'race', opponents: '1' },
		] ) {
			await game.open( { query } );
			await expect( page.getByTestId( 'race-hud' ) ).toBeVisible();
			const geometry = await page.evaluate( () => {
				const raceHud = document.querySelector( '[data-testid="race-hud"]' ).getBoundingClientRect();
				const timer = document.getElementById( 'lap-timer' ).getBoundingClientRect();
				const speedometer = document.querySelector( '[data-testid="speedometer"]' ).getBoundingClientRect();
				const controls = document.querySelector( '[data-testid="hud-controls"]' ).getBoundingClientRect();
				const minimap = document.querySelector( '[data-testid="minimap"]' ).getBoundingClientRect();
				const perf = document.querySelector( '[data-testid="perf-overlay"]' ).getBoundingClientRect();
				const targets = [ ...document.querySelectorAll( '#hud-controls button' ) ].map( ( button ) => {
					const rect = button.getBoundingClientRect();
					return { width: rect.width, height: rect.height };
				} );
				return {
					raceHud: { bottom: raceHud.bottom },
					timer: { top: timer.top },
					speedometer: {
						left: speedometer.left,
						top: speedometer.top,
						right: speedometer.right,
						bottom: speedometer.bottom,
					},
					controls: { left: controls.left, bottom: controls.bottom },
					minimap: {
						left: minimap.left,
						top: minimap.top,
						right: minimap.right,
						bottom: minimap.bottom,
					},
					perf: { top: perf.top, right: perf.right, bottom: perf.bottom },
					targets,
					viewport: { width: innerWidth, height: innerHeight },
				};
			} );
			expect( geometry.raceHud.bottom + 12 ).toBeLessThanOrEqual( geometry.timer.top );
			expect( geometry.speedometer.top ).toBeGreaterThanOrEqual( geometry.controls.bottom );
			expect( geometry.speedometer.left ).toBeGreaterThanOrEqual( 0 );
			expect( geometry.speedometer.right ).toBeLessThanOrEqual( geometry.viewport.width );
			expect( geometry.speedometer.bottom ).toBeLessThanOrEqual( geometry.viewport.height );
			expect( geometry.minimap.left ).toBeGreaterThanOrEqual( 0 );
			expect( geometry.minimap.right ).toBeLessThanOrEqual( geometry.viewport.width );
			expect( geometry.minimap.bottom ).toBeLessThanOrEqual( geometry.viewport.height );
			expect( geometry.perf.top ).toBeGreaterThanOrEqual( geometry.controls.bottom );
			expect( geometry.perf.right ).toBeLessThanOrEqual( geometry.viewport.width );
			expect( geometry.perf.bottom ).toBeLessThanOrEqual( geometry.viewport.height );
			expect( geometry.targets.length ).toBeGreaterThanOrEqual( 3 );
			for ( const target of geometry.targets ) {
				expect( target.width ).toBeGreaterThanOrEqual( 44 );
				expect( target.height ).toBeGreaterThanOrEqual( 44 );
			}
		}
	} );

	test( 'short landscape keeps essential HUD and minimap without collisions', async ( { page } ) => {
		await page.setViewportSize( { width: 812, height: 375 } );
		const game = new GamePage( page );
		await game.open( { query: { mode: 'race', opponents: '5', laps: '3' } } );
		await expect( page.getByTestId( 'minimap' ) ).toBeVisible();
		await expect( page.locator( '.race-hud__list' ) ).toBeHidden();
		await expect( page.getByTestId( 'race-position' ) ).toBeVisible();
		await expect( page.getByTestId( 'race-lap' ) ).toBeVisible();
		await expect( page.locator( '#lap-timer .current' ) ).toBeVisible();

		const geometry = await page.evaluate( () => {
			const stack = document.getElementById( 'race-hud-stack' ).getBoundingClientRect();
			const minimap = document.querySelector( '[data-testid="minimap"]' ).getBoundingClientRect();
			const speedometer = document.querySelector( '[data-testid="speedometer"]' ).getBoundingClientRect();
			return {
				stackBottom: stack.bottom,
				minimap: {
					left: minimap.left,
					top: minimap.top,
					right: minimap.right,
					bottom: minimap.bottom,
					width: minimap.width,
				},
				speedometerLeft: speedometer.left,
				viewport: { width: innerWidth, height: innerHeight },
			};
		} );
		expect( geometry.minimap.top ).toBeGreaterThan( geometry.stackBottom );
		expect( geometry.minimap.width ).toBeGreaterThanOrEqual( 126 );
		expect( geometry.minimap.width ).toBeLessThanOrEqual( 164 );
		expect( geometry.minimap.right ).toBeLessThan( geometry.speedometerLeft );
		expect( geometry.minimap.bottom ).toBeLessThanOrEqual( geometry.viewport.height );

		await page.getByTestId( 'perf-overlay' ).click();
		await expect( page.getByTestId( 'perf-overlay-details' ) ).toBeVisible();
		const compactPerf = await page.evaluate( () => {
			const perf = document.getElementById( 'perf-overlay' ).getBoundingClientRect();
			const speedometer = document.querySelector( '[data-testid="speedometer"]' ).getBoundingClientRect();
			return { perfBottom: perf.bottom, speedometerTop: speedometer.top };
		} );
		expect( compactPerf.perfBottom ).toBeLessThanOrEqual( compactPerf.speedometerTop );
		await page.getByTestId( 'perf-overlay' ).click();

		await page.setViewportSize( { width: 390, height: 844 } );
		await expect( page.getByTestId( 'minimap' ) ).toBeVisible();
		await expect( page.locator( '.race-hud__list' ) ).toBeVisible();
		const portrait = await page.evaluate( () => {
			const minimap = document.querySelector( '[data-testid="minimap"]' ).getBoundingClientRect();
			const speedometer = document.querySelector( '[data-testid="speedometer"]' ).getBoundingClientRect();
			return {
				minimap: {
					left: minimap.left,
					right: minimap.right,
					bottom: minimap.bottom,
					width: minimap.width,
				},
				speedometerLeft: speedometer.left,
				viewport: { width: innerWidth, height: innerHeight },
			};
		} );
		expect( portrait.minimap.width ).toBeGreaterThanOrEqual( 126 );
		expect( portrait.minimap.width ).toBeLessThanOrEqual( 164 );
		expect( portrait.minimap.left ).toBeGreaterThanOrEqual( 0 );
		expect( portrait.minimap.right ).toBeLessThan( portrait.speedometerLeft );
		expect( portrait.minimap.bottom ).toBeLessThanOrEqual( portrait.viewport.height );

		await page.setViewportSize( { width: 600, height: 299 } );
		await expect( page.getByTestId( 'minimap' ) ).toBeHidden();
	} );

	test( 'expanded FPS details grow down from the top-right controls', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( { query: { mode: 'solo' } } );
		const perf = page.getByTestId( 'perf-overlay' );
		await expect( perf ).toHaveClass( /perf-overlay--fps-only/ );
		await perf.click();
		await expect( perf ).toHaveClass( /perf-overlay--details/ );
		await expect( page.getByTestId( 'perf-overlay-details' ) ).toBeVisible();
		const geometry = await page.evaluate( () => {
			const controls = document.getElementById( 'hud-controls' ).getBoundingClientRect();
			const overlay = document.getElementById( 'perf-overlay' ).getBoundingClientRect();
			return {
				controlsBottom: controls.bottom,
				overlayTop: overlay.top,
				overlayRight: overlay.right,
				overlayBottom: overlay.bottom,
				viewport: { width: innerWidth, height: innerHeight },
			};
		} );
		expect( geometry.overlayTop ).toBeGreaterThanOrEqual( geometry.controlsBottom );
		expect( geometry.overlayRight ).toBeLessThanOrEqual( geometry.viewport.width );
		expect( geometry.overlayBottom ).toBeLessThanOrEqual( geometry.viewport.height );
	} );

	test( 'solo point-to-point finish stores a PB, locks input, and restarts', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( {
			query: {
				track: 'sprint-straight',
				mode: 'solo',
			},
		} );
		await page.evaluate( () => {
			const app = window.__GAME_DEBUG__._app;
			const track = app.trackNavigation;
			const before = track.sampleAtS( track.length - 0.5 );
			app.lapTimer.running = true;
			app.lapTimer.currentLapTime = 9.5;
			app.lapTimer.nextCheckpointIndex = app.lapTimer.checkpointGates.length;
			app.ghostRecorder?.begin( app.vehicle );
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
		await expect( page.getByTestId( 'sprint-result-pb' ) ).toContainText( 'PERSONAL BEST' );
		const state = await page.evaluate( () => ( {
			finished: window.__GAME_DEBUG__._app._sprintFinished,
			best: window.__GAME_DEBUG__._app.lapTimer.bestLap,
			layout: window.__GAME_DEBUG__._app.trackLayout,
		} ) );
		expect( state.finished ).toBe( true );
		expect( state.best ).toBeGreaterThan( 0 );
		expect( state.layout ).toBe( 'point-to-point' );

		await page.getByTestId( 'sprint-restart' ).click();
		await expect( page.getByTestId( 'sprint-results' ) ).toBeHidden();
		expect( await page.evaluate( () => window.__GAME_DEBUG__._app._sprintFinished ) ).toBe( false );
	} );

	test( 'point-to-point bot finishes, despawns, and keeps first place', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( {
			query: {
				track: 'sprint-straight',
				mode: 'race',
				opponents: '1',
				botDifficulty: 'medium',
			},
		} );
		await page.evaluate( () => window.__GAME_DEBUG__.setPlayerActiveForTest( false ) );
		let botFinished = false;
		for ( let elapsed = 0; elapsed < 1200; elapsed += 30 ) {
			await game.step( 30 );
			botFinished = await page.evaluate( () => (
				window.__GAME_DEBUG__._app.raceSession.isFinishedVehicle( 1001 )
			) );
			if ( botFinished ) break;
		}
		expect( botFinished ).toBe( true );
		expect( await page.evaluate( () => window.__GAME_DEBUG__._app.vehicleRegistry.get( 1001 ) ) )
			.toBeNull();

		const finish = await page.evaluate( () => window.__GAME_DEBUG__.completeRaceLapForTest() );
		expect( finish.finished ).toBe( true );
		const order = await page.evaluate( () => (
			window.__GAME_DEBUG__._app.raceSession.finalStandings.map( ( row ) => row.id )
		) );
		expect( order[ 0 ] ).toBe( 1001 );
	} );
} );
