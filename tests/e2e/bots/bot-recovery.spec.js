import { test, expect } from '../../helpers/test.js';
import { BotGamePage } from '../../helpers/BotGamePage.js';

test.describe( 'bot recovery', () => {
	test( 'detects wrong-way placement, reverses, realigns, and resumes', async ( { page } ) => {
		const game = new BotGamePage( page );
		await game.openBots( { opponents: 1, difficulty: 'medium', botSeed: 100 } );
		const placed = await page.evaluate( () => (
			window.__GAME_DEBUG__.setBotTrackPoseForTest( 1001, 40, 0, Math.PI )
		) );
		expect( placed ).toBe( true );

		const states = new Set();
		let returnedToNormal = false;
		for ( let stepped = 0; stepped < 900; stepped += 15 ) {
			await game.step( 15 );
			const state = await game.getBotState( 1001 );
			states.add( state.recoveryState );
			if (
				states.has( 'REVERSE' )
				&& state.recoveryState === 'NORMAL'
				&& state.currentSpeed > 1
			) {
				returnedToNormal = true;
				break;
			}
		}

		const telemetry = await game.getBotTelemetry( 1001 );
		expect( states.has( 'BRAKE_AND_ASSESS' ) ).toBe( true );
		expect( states.has( 'REVERSE' ) ).toBe( true );
		expect( states.has( 'REALIGN' ) ).toBe( true );
		expect( returnedToNormal ).toBe( true );
		expect( telemetry.recoveryCount ).toBe( 1 );
		expect( telemetry.resetCount ).toBe( 0 );
	} );
} );
