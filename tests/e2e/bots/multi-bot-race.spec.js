import { test, expect } from '../../helpers/test.js';
import { BotGamePage } from '../../helpers/BotGamePage.js';

test.describe( 'multi-bot race', () => {
	for ( const difficulty of [ 'medium', 'hard', 'expert' ] ) test(
		`five ${ difficulty } bots race naturally and all finish a lap`,
		async ( { page } ) => {
		const game = new BotGamePage( page );
		await game.openBots( { opponents: 5, difficulty, botSeed: 100 } );
		await game.step( 1 );

		const initial = await page.evaluate( () => (
			window.__GAME_DEBUG__._app.botManager.lastSnapshot.vehicles.map( ( vehicle ) => ( {
				id: vehicle.id,
				x: vehicle.position.x,
				z: vehicle.position.z,
			} ) )
		) );
		const ids = ( await game.getBots() ).map( ( bot ) => bot.id );
		expect( ids ).toEqual( [ 1001, 1002, 1003, 1004, 1005 ] );
		for ( let i = 0; i < initial.length; i ++ ) {
			for ( let j = i + 1; j < initial.length; j ++ ) {
				expect( Math.hypot(
					initial[ i ].x - initial[ j ].x,
					initial[ i ].z - initial[ j ].z,
				) ).toBeGreaterThan( 1 );
			}
		}

		const tacticalStates = new Set();
		let allLapped = false;
		for ( let stepped = 1; stepped < 6600; stepped += 300 ) {
			await game.step( 300 );
			const states = await Promise.all( ids.map( ( id ) => game.getBotState( id ) ) );
			for ( const state of states ) tacticalStates.add( state.tacticalState );
			if ( states.every( ( state ) => state.lap >= 1 ) ) {
				allLapped = true;
				break;
			}
		}

		expect( allLapped ).toBe( true );
		expect(
			tacticalStates.has( 'FOLLOW' )
				|| tacticalStates.has( 'OVERTAKE_LEFT' )
				|| tacticalStates.has( 'OVERTAKE_RIGHT' ),
		).toBe( true );
		for ( const id of ids ) {
			const state = await game.getBotState( id );
			const telemetry = await game.getBotTelemetry( id );
			expect( state.lap ).toBeGreaterThanOrEqual( 1 );
			expect( telemetry.resetCount ).toBe( 0 );
			expect( telemetry ).toEqual( expect.objectContaining( {
				abortedOvertakes: expect.any( Number ),
				timesPassed: expect.any( Number ),
				passCompletionRate: expect.any( Number ),
				followTime: expect.any( Number ),
				overtakeTime: expect.any( Number ),
				avoidCollisionTime: expect.any( Number ),
				defenseTime: expect.any( Number ),
				singleFileTime: expect.any( Number ),
			} ) );
			expect( state ).toEqual( expect.objectContaining( {
				opponentGap: expect.any( Number ),
				passConfirmTicks: expect.any( Number ),
				corridorRiskLeft: expect.any( Number ),
				corridorRiskRight: expect.any( Number ),
			} ) );
			expect( Number.isFinite( state.currentSpeed ) ).toBe( true );
		}
	},
	);
} );
