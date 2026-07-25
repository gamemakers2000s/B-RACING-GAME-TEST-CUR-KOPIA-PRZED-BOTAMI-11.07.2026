import { test, expect } from '../../helpers/test.js';
import { BotGamePage } from '../../helpers/BotGamePage.js';

test.describe( 'bot determinism', () => {
	test( 'same seed repeats hashes and read-only debug rendering does not alter them', async ( { page } ) => {
		const game = new BotGamePage( page );
		const run = async ( botDebug ) => {
			await game.openBots( {
				opponents: 1,
				difficulty: 'medium',
				botSeed: 100,
				botDebug,
			} );
			await game.step( 1800 );
			return game.getBotHashes();
		};

		const first = await run( false );
		const second = await run( false );
		const withDebug = await run( true );

		expect( first.series ).toHaveLength( 60 );
		expect( second.series ).toEqual( first.series );
		expect( withDebug.series ).toEqual( first.series );
		expect( withDebug.current ).toBe( first.current );
	} );
} );
