import { test, expect } from '../../helpers/test.js';
import { BotGamePage } from '../../helpers/BotGamePage.js';

test.describe( 'single bot lap', () => {
	test( 'medium bot completes the default track through normal physics inputs', async ( { page } ) => {
		const game = new BotGamePage( page );
		await game.openBots( { opponents: 1, difficulty: 'medium', botSeed: 100 } );
		expect( await page.evaluate( () => (
			window.__GAME_DEBUG__.setPlayerActiveForTest( false )
		) ) ).toBe( true );

		const result = await game.stepUntilLap( 1001, 1, { maxTicks: 4200 } );
		const telemetry = await game.getBotTelemetry( 1001 );

		expect( result.reached ).toBe( true );
		expect( result.state.lap ).toBeGreaterThanOrEqual( 1 );
		expect( Number.isFinite( result.state.currentSpeed ) ).toBe( true );
		expect( Number.isFinite( result.state.lateralError ) ).toBe( true );
		expect( telemetry.resetCount ).toBe( 0 );
		expect( telemetry.brakingTime ).toBeGreaterThan( 0 );
		expect( telemetry.lapTimes[ 0 ] ).toBeGreaterThan( 0 );
	} );

	test( 'expert records a clean flying lap in at most ten seconds', async ( { page } ) => {
		const game = new BotGamePage( page );
		await game.openBots( { opponents: 1, difficulty: 'expert', botSeed: 100 } );
		expect( await page.evaluate( () => (
			window.__GAME_DEBUG__.setPlayerActiveForTest( false )
		) ) ).toBe( true );

		let telemetry = await game.getBotTelemetry( 1001 );
		// Stop after the first complete flying lap, before the race-finish
		// lifecycle despawns the bot and removes its live telemetry object.
		for ( let stepped = 0; stepped < 3000 && telemetry.lapTimes.length < 2; stepped += 300 ) {
			await game.step( 300 );
			telemetry = await game.getBotTelemetry( 1001 );
		}
		expect( telemetry.lapTimes.length ).toBeGreaterThanOrEqual( 2 );
		expect( Math.min( ...telemetry.lapTimes.slice( 1 ) ) ).toBeLessThanOrEqual( 10 );
		expect( telemetry.resetCount ).toBe( 0 );
		expect( telemetry.recoveryCount ).toBe( 0 );
	} );
} );
