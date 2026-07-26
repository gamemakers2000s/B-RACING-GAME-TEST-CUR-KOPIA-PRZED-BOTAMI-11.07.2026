import { test, expect } from '../../helpers/test.js';
import { BotGamePage } from '../../helpers/BotGamePage.js';
import { EDITOR_BOT_TRACK } from '../../fixtures/botTracks.js';

test.describe( 'custom editor track', () => {
	test( 'builds navigation and completes a lap without manual waypoints', async ( { page } ) => {
		await page.addInitScript( ( fixture ) => {
			localStorage.setItem( 'racing.track.draft', JSON.stringify( {
				...fixture,
				id: '__draft__',
			} ) );
		}, EDITOR_BOT_TRACK );

		const game = new BotGamePage( page );
		await game.openBots( {
			opponents: 1,
			difficulty: 'expert',
			botSeed: 100,
			botExperiment: 'difficulty-v2',
			track: '__draft__',
		} );
		const navigation = await page.evaluate( () => window.__GAME_DEBUG__.getTrackNavigation() );
		expect( navigation.id ).toBe( '__draft__' );
		expect( navigation.closed ).toBe( true );
		expect( navigation.pointCount ).toBeGreaterThan( EDITOR_BOT_TRACK.cells.length );
		expect( await page.evaluate( () => (
			window.__GAME_DEBUG__.setPlayerActiveForTest( false )
		) ) ).toBe( true );

		const result = await game.stepUntilLap( 1001, 1, { maxTicks: 6000 } );
		expect( result.reached ).toBe( true );
		expect( ( await game.getBotTelemetry( 1001 ) ).resetCount ).toBe( 0 );
	} );
} );
