import { test, expect } from '../../helpers/test.js';
import { GamePage } from '../../helpers/GamePage.js';

test.describe( 'player telemetry session', () => {
	test( 'configures a five-lap last-grid Difficulty v2 race and samples every vehicle', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( {
			query: {
				track: 'default',
				mode: 'race',
				laps: '5',
				opponents: '5',
				botDifficulty: 'expert',
				botExperiment: 'difficulty-v2',
				playerGrid: 'last',
				playerTelemetry: '1',
			},
		} );

		expect( await page.evaluate( () => window.__GAME_DEBUG__.getRaceState() ) ).toMatchObject( {
			mode: 'race',
			raceLaps: 5,
			opponents: 5,
		} );
		const bots = await page.evaluate( () => window.__GAME_DEBUG__.getBots() );
		expect( bots ).toHaveLength( 5 );
		expect( bots.every( ( bot ) => bot.difficulty === 'expert' ) ).toBe( true );
		const gridDistances = await page.evaluate( () => {
			const app = window.__GAME_DEBUG__._app;
			const length = app.trackNavigation.length;
			return app.vehicleRegistry.values().map( ( entity ) => {
				const s = app.trackNavigation.project( entity.vehicle.spherePos, null )?.s ?? 0;
				return { id: entity.id, distance: s > length * 0.5 ? s - length : s };
			} );
		} );
		const playerDistance = gridDistances.find( ( row ) => row.id === 0 ).distance;
		expect( gridDistances.filter( ( row ) => row.id !== 0 ).every( ( row ) => playerDistance < row.distance ) )
			.toBe( true );

		await game.step( 240 );
		const telemetry = await page.evaluate( () => window.__GAME_DEBUG__.getPlayerTelemetry() );
		expect( telemetry.metadata ).toMatchObject( {
			trackId: 'default',
			mode: 'race',
			laps: 5,
			opponents: 5,
			botDifficulty: 'expert',
			botExperiment: 'difficulty-v2',
			playerGrid: 'last',
		} );
		expect( telemetry.samples.length ).toBeGreaterThan( 0 );
		expect( telemetry.samples.at( - 1 ).opponents ).toHaveLength( 5 );
	} );
} );
