import { test, expect } from '../../helpers/test.js';
import { BotGamePage } from '../../helpers/BotGamePage.js';

/**
 * @param {import('@playwright/test').Page} page
 * @param {'medium'|'hard'|'expert'} difficulty
 */
async function measureCoastingLap( page, difficulty ) {
	const game = new BotGamePage( page );
	await game.openBots( {
		opponents: 1,
		difficulty,
		botSeed: 100,
		botExperiment: 'coast-natural',
	} );
	expect( await page.evaluate( () => (
		window.__GAME_DEBUG__.setPlayerActiveForTest( false )
	) ) ).toBe( true );

	return page.evaluate( async () => {
		const debug = window.__GAME_DEBUG__;
		const botId = 1001;
		/** @type {any[]} */
		const episodes = [];
		/** @type {any} */
		let active = null;
		let modeSwitches = 0;
		let lastMode = 'DRIVE';
		let lastSwitchTick = - 999;
		let oscillationViolations = 0;
		let shortEpisodes = 0;
		let tick = 0;
		const maxTicks = 3600;

		while ( tick < maxTicks ) {
			debug.step( 1 );
			tick ++;
			const state = debug.getBotState( botId );
			const input = debug.getBotInput( botId );
			if ( ! state || ! input ) continue;
			const mode = state.longitudinalMode ?? 'DRIVE';
			if ( mode !== lastMode ) {
				modeSwitches ++;
				if ( tick - lastSwitchTick < 6
					&& ( ( lastMode === 'DRIVE' && mode === 'COAST' )
						|| ( lastMode === 'COAST' && mode === 'DRIVE' ) )
				) {
					oscillationViolations ++;
				}
				lastSwitchTick = tick;
				lastMode = mode;
			}

			const coasting = mode === 'COAST'
				&& state.recoveryState === 'NORMAL'
				&& ( state.currentSpeed ?? 0 ) > 3
				&& input.throttle <= 0.05
				&& input.brake <= 0.05;

			if ( coasting ) {
				if ( ! active ) {
					active = {
						start: tick,
						end: tick,
						reason: state.coastReason ?? null,
						ticks: 1,
						limitSource: state.speedLimitSource ?? null,
					};
				} else {
					active.end = tick;
					active.ticks ++;
					active.reason = state.coastReason ?? active.reason;
					active.limitSource = state.speedLimitSource ?? active.limitSource;
				}
			} else if ( active ) {
				if ( active.ticks >= 4 ) episodes.push( active );
				else shortEpisodes ++;
				active = null;
			}

			const telemetry = debug.getBotTelemetry( botId );
			if ( telemetry?.lapTimes?.length >= 2 ) break;
		}
		if ( active ) {
			if ( active.ticks >= 4 ) episodes.push( active );
			else shortEpisodes ++;
		}
		const telemetry = debug.getBotTelemetry( botId );
		return {
			episodes,
			modeSwitches,
			lastSwitchTick,
			oscillationViolations,
			shortEpisodes,
			telemetry,
			longEnoughEpisodes: episodes.filter( ( episode ) => episode.ticks >= 6 ),
			beforeLimit: episodes.filter( ( episode ) => (
				episode.reason === 'CURVE'
				|| episode.reason === 'TRACK_LIMIT'
				|| episode.reason === 'TACTICAL'
				|| episode.reason === 'TRAFFIC'
				|| episode.limitSource === 'CURVE'
				|| episode.limitSource === 'TRACK_LIMIT'
			) ),
		};
	} );
}

test.describe( 'bot lift-and-coast', () => {
	for ( const difficulty of /** @type {const} */ ( [ 'medium', 'hard', 'expert' ] ) ) {
		test( `${ difficulty } records natural coast episodes on a flying lap`, async ( { page } ) => {
			const stats = await measureCoastingLap( page, difficulty );
			expect( stats.telemetry.lapTimes.length ).toBeGreaterThanOrEqual( 2 );
			expect( stats.longEnoughEpisodes.length ).toBeGreaterThanOrEqual( 2 );
			expect( stats.beforeLimit.length ).toBeGreaterThanOrEqual( 1 );
			expect( stats.shortEpisodes ).toBeLessThanOrEqual( 1 );
			expect( stats.oscillationViolations ).toBeLessThanOrEqual( difficulty === 'expert' ? 2 : 0 );
			expect( stats.telemetry.coastRatio ).toBeGreaterThanOrEqual(
				difficulty === 'expert' ? 0.012 : 0.055,
			);
			expect( stats.telemetry.coastRatio ).toBeLessThanOrEqual( 0.25 );
			expect( stats.telemetry.coastEpisodes ).toBeGreaterThanOrEqual( 2 );
			for ( const episode of stats.longEnoughEpisodes ) {
				expect( episode.ticks ).toBeGreaterThanOrEqual( 6 );
			}
		} );
	}
} );
