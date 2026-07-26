import { test, expect } from '../../helpers/test.js';
import { BotGamePage } from '../../helpers/BotGamePage.js';

test.describe( 'bots disabled regression', () => {
	test( 'opponents=0 keeps the one-player runtime and performs no AI tick work', async ( { page } ) => {
		const game = new BotGamePage( page );
		await game.openBots( { opponents: 0, difficulty: 'medium', botSeed: 100 } );
		expect( await game.getBots() ).toEqual( [] );

		const before = await page.evaluate( () => ( {
			vehicles: window.__GAME_DEBUG__._app.vehicleRegistry.values().length,
			snapshot: window.__GAME_DEBUG__._app.botManager?.lastSnapshot ?? null,
			hashes: window.__GAME_DEBUG__.getBotStateHash(),
		} ) );
		expect( before.vehicles ).toBe( 1 );
		expect( before.snapshot ).toBeNull();

		await game.setInput( {
			steer: 0,
			throttle: 1,
			brake: 0,
			reverse: 0,
			restartPressed: false,
			pausePressed: false,
			source: 'test',
		} );
		await game.step( 90 );
		const after = await game.getState();
		const botInternals = await page.evaluate( () => ( {
			snapshot: window.__GAME_DEBUG__._app.botManager?.lastSnapshot ?? null,
			hashes: window.__GAME_DEBUG__.getBotStateHash(),
		} ) );
		expect( after.vehicle.speed ).toBeGreaterThan( 0 );
		expect( botInternals.snapshot ).toBeNull();
		expect( botInternals.hashes ).toEqual( { current: '00000000', series: [] } );
	} );
} );
