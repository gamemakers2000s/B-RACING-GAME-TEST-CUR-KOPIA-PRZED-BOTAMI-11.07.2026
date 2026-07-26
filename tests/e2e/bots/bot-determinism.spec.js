import { test, expect } from '../../helpers/test.js';
import { BotGamePage } from '../../helpers/BotGamePage.js';

test.describe( 'bot determinism', () => {
	test( 'uses Difficulty v2 as the official Expert without an experiment parameter', async ( { page } ) => {
		const game = new BotGamePage( page );
		await game.openBots( {
			opponents: 1,
			difficulty: 'expert',
			botSeed: 100,
		} );

		const profile = await page.evaluate( () => {
			const app = window.__GAME_DEBUG__._app;
			const system = [ ...app.botManager.systems.values() ][ 0 ];
			return {
				runtimeExperiment: app.runtime.botExperiment,
				profileExperiment: system.profile.experimentId,
				racingLineStrategy: system.profile.racingLineStrategy,
				controlledPressureEnabled: system.profile.controlledPressureEnabled,
				longitudinalCoastEnabled: system.profile.longitudinalCoastEnabled,
			};
		} );

		expect( profile ).toEqual( {
			runtimeExperiment: 'control',
			profileExperiment: 'control',
			racingLineStrategy: 'apex',
			controlledPressureEnabled: true,
			longitudinalCoastEnabled: true,
		} );
	} );

	test( 'same seed repeats hashes and read-only debug rendering does not alter them', async ( { page } ) => {
		const game = new BotGamePage( page );
		const run = async ( botDebug ) => {
			await game.openBots( {
				opponents: 1,
				difficulty: 'expert',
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
