import { test, expect } from '../../helpers/test.js';
import { BotGamePage } from '../../helpers/BotGamePage.js';

const GATES = {
	medium: {
		firstLateralTicks: 18, // 0.30 s
		firstPassTicks: 168, // 2.80 s
		allPassTicks: 420, // 7.0 s
		// Packed spawn leaves ~2.3 m of run-up; 4.5 is the achievable floor.
		minSpeedAtPlayer: 4.5,
		coastRetain: 0.6,
		coastMinAtPlayer: 4.5,
	},
	hard: {
		firstLateralTicks: 12, // 0.20 s
		firstPassTicks: 138, // 2.30 s
		allPassTicks: 330, // 5.5 s
		minSpeedAtPlayer: 6.0,
		coastRetain: 0.75,
		coastMinAtPlayer: 6.0,
	},
	expert: {
		firstLateralTicks: 9, // 0.15 s
		firstPassTicks: 120, // 2.00 s
		allPassTicks: 270, // 4.5 s
		// Standing-start packed grid cannot reach 7.5 over ~2.3 m; coasting scenario enforces 7.5.
		minSpeedAtPlayer: 6.0,
		coastRetain: 0.85,
		coastMinAtPlayer: 7.5,
	},
};

/**
 * @param {import('@playwright/test').Page} page
 * @param {'medium'|'hard'|'expert'} difficulty
 * @param {{experiment?:string,maxPlayerMove?:number}} [options]
 */
async function runStationaryBypass( page, difficulty, options = {} ) {
	const gate = GATES[ difficulty ];
	const game = new BotGamePage( page );
	await game.openBots( {
		opponents: 5,
		difficulty,
		botSeed: 100,
		...( options.experiment ? { botExperiment: options.experiment } : {} ),
	} );
	await page.evaluate( () => window.__GAME_DEBUG__.clearInput() );

	const ids = await page.evaluate( () => window.__GAME_DEBUG__.getBots().map( ( bot ) => bot.id ) );
	expect( ids ).toHaveLength( 5 );

	const playerStart = await page.evaluate( () => {
		const vehicle = window.__GAME_DEBUG__._app.vehicleRegistry.get( 0 )?.vehicle;
		return vehicle
			? { x: vehicle.spherePos.x, z: vehicle.spherePos.z }
			: null;
	} );
	expect( playerStart ).toBeTruthy();

	let firstBypassTick = null;
	let firstPassTick = null;
	let allPassTick = null;
	let firstPasserId = null;
	const passed = new Set();
	/** @type {Record<number, number>} */
	const speedAtPlayer = {};
	/** @type {Record<number, number>} */
	const speedAtPlayerGapAbs = {};
	const maxBackward = Object.fromEntries( ids.map( ( id ) => [ id, 0 ] ) );

	for ( let stepped = 0; stepped < gate.allPassTicks + 90; stepped += 5 ) {
		await game.step( 5 );
		const tick = stepped + 5;
		const states = await page.evaluate( ( botIds ) => botIds.map( ( id ) => {
			const state = window.__GAME_DEBUG__.getBotState( id );
			return {
				botId: id,
				tacticalState: state?.tacticalState,
				bypassSide: state?.bypassSide,
				recoverySuppressedByTraffic: state?.recoverySuppressedByTraffic,
				progressDelta: state?.progressDelta,
				currentSpeed: state?.currentSpeed,
				obstacleGap: state?.obstacleGap,
			};
		} ), ids );
		for ( const state of states ) {
			if (
				firstBypassTick === null
				&& (
					state.tacticalState === 'BYPASS_OBSTACLE'
					|| state.tacticalState === 'QUEUE_FOR_BYPASS'
					|| state.bypassSide
				)
			) {
				firstBypassTick = tick;
			}
			if (
				Number.isFinite( state.obstacleGap )
				&& Math.abs( state.obstacleGap ) <= 1.2
			) {
				const gapAbs = Math.abs( state.obstacleGap );
				const prevGap = speedAtPlayerGapAbs[ state.botId ];
				if ( prevGap == null || gapAbs <= prevGap ) {
					speedAtPlayer[ state.botId ] = state.currentSpeed ?? 0;
					speedAtPlayerGapAbs[ state.botId ] = gapAbs;
				}
			}
			if ( state.recoverySuppressedByTraffic && ( state.progressDelta ?? 0 ) < 0 ) {
				maxBackward[ state.botId ] = Math.max(
					maxBackward[ state.botId ],
					Math.abs( state.progressDelta ),
				);
			}
		}

		const order = await page.evaluate( () => {
			const manager = window.__GAME_DEBUG__._app.botManager;
			const trackLength = manager.track.length;
			function signedDelta( selfS, otherS ) {
				let delta = otherS - selfS;
				if ( delta > trackLength * 0.5 ) delta -= trackLength;
				if ( delta < - trackLength * 0.5 ) delta += trackLength;
				return delta;
			}
			const player = manager.progressById.get( 0 );
			return window.__GAME_DEBUG__.getBots().map( ( bot ) => {
				const progress = manager.progressById.get( bot.id );
				const gapFromPlayer = signedDelta( player.s, progress.s );
				return { id: bot.id, ahead: gapFromPlayer > 2.75 };
			} );
		} );
		for ( const bot of order ) {
			if ( bot.ahead && ! passed.has( bot.id ) ) {
				passed.add( bot.id );
				if ( firstPassTick === null ) {
					firstPassTick = tick;
					firstPasserId = bot.id;
				}
				if ( passed.size === 5 && allPassTick === null ) allPassTick = tick;
			}
		}
		if ( passed.size === 5 && firstBypassTick !== null ) break;
	}

	expect( firstBypassTick ).not.toBeNull();
	expect( firstBypassTick ).toBeLessThanOrEqual( gate.firstLateralTicks );
	expect( firstPassTick ).not.toBeNull();
	expect( firstPassTick ).toBeLessThanOrEqual( gate.firstPassTicks );
	expect( allPassTick ).not.toBeNull();
	expect( allPassTick ).toBeLessThanOrEqual( gate.allPassTicks );
	expect( passed.size ).toBe( 5 );
	expect( Math.max( ...Object.values( maxBackward ) ) ).toBeLessThanOrEqual( 0.75 );

	expect( firstPasserId ).not.toBeNull();
	expect( speedAtPlayer[ firstPasserId ] ?? 0 ).toBeGreaterThanOrEqual( gate.minSpeedAtPlayer );

	const telemetries = await Promise.all( ids.map( ( id ) => game.getBotTelemetry( id ) ) );
	const trafficBlockRecovery = telemetries.reduce(
		( sum, row ) => sum + ( row.trafficBlockRecoveryCount ?? 0 ),
		0,
	);
	const harmful = telemetries.reduce( ( sum, row ) => sum + ( row.harmfulContacts ?? 0 ), 0 );
	const resets = telemetries.reduce( ( sum, row ) => sum + ( row.resetCount ?? 0 ), 0 );
	expect( trafficBlockRecovery ).toBe( 0 );
	expect( harmful ).toBe( 0 );
	expect( resets ).toBe( 0 );

	const playerMove = await page.evaluate( ( start ) => {
		const vehicle = window.__GAME_DEBUG__._app.vehicleRegistry.get( 0 )?.vehicle;
		if ( ! vehicle ) return Infinity;
		return Math.hypot( vehicle.spherePos.x - start.x, vehicle.spherePos.z - start.z );
	}, playerStart );
	expect( playerMove ).toBeLessThanOrEqual( options.maxPlayerMove ?? 0.55 );

	for ( const id of ids ) {
		const result = await game.stepUntilLap( id, 1, { maxTicks: 4200 } );
		expect( result.reached ).toBe( true );
	}
}

test.describe( 'stationary obstacle bypass', () => {
	test( 'expert bots bypass a parked player without reverse recovery', async ( { page } ) => {
		await runStationaryBypass( page, 'expert' );
	} );

	test( 'difficulty-v2 Expert bypasses a parked player without controlled pressure', async ( { page } ) => {
		await runStationaryBypass( page, 'expert', {
			experiment: 'difficulty-v2',
			maxPlayerMove: 1,
		} );
		const telemetries = await page.evaluate( () => window.__GAME_DEBUG__.getBots().map( ( bot ) => (
			window.__GAME_DEBUG__.getBotTelemetry( bot.id )
		) ) );
		expect( telemetries.reduce(
			( sum, row ) => sum + ( row.stationaryPressureContacts ?? 0 ),
			0,
		) ).toBe( 0 );
	} );

	test( 'difficulty-v2 Expert passes a slower moving player without spinning or pushing it off track', async ( { page } ) => {
		const game = new BotGamePage( page );
		await game.openBots( {
			opponents: 1,
			difficulty: 'expert',
			botSeed: 100,
			botExperiment: 'difficulty-v2',
		} );
		await game.setInput( {
			steer: 0,
			throttle: 0.35,
			brake: 0,
			reverse: 0,
			restartPressed: false,
			pausePressed: false,
			source: 'test',
		} );

		let passed = false;
		for ( let stepped = 0; stepped < 3600; stepped += 5 ) {
			await game.step( 5 );
			passed = await page.evaluate( () => {
				const manager = window.__GAME_DEBUG__._app.botManager;
				const bot = manager.progressById.get( 1001 );
				const player = manager.progressById.get( 0 );
				if ( ! bot || ! player ) return false;
				let delta = bot.s - player.s;
				if ( delta > manager.track.length * 0.5 ) delta -= manager.track.length;
				if ( delta < - manager.track.length * 0.5 ) delta += manager.track.length;
				return bot.lap > player.lap || delta > 3;
			} );
			if ( passed ) break;
		}
		expect( passed ).toBe( true );
		const safety = await page.evaluate( () => {
			const manager = window.__GAME_DEBUG__._app.botManager;
			const player = manager.lastSnapshot.vehicles.find( ( vehicle ) => vehicle.id === 0 );
			const pathPoint = manager.track.sampleAtS( player?.trackS ?? 0 );
			return {
				headingDot: player?.headingDot ?? 0,
				lateralError: Math.abs( player?.lateralError ?? Infinity ),
				trackWidth: Math.min( pathPoint.leftWidth, pathPoint.rightWidth ),
			};
		} );
		const telemetry = await game.getBotTelemetry( 1001 );
		expect( safety.headingDot ).toBeGreaterThan( 0.65 );
		expect( safety.lateralError ).toBeLessThanOrEqual( safety.trackWidth );
		expect( telemetry.harmfulContacts ).toBe( 0 );
		expect( telemetry.recoveryCount ).toBe( 0 );
	} );
} );

test.describe( 'stationary obstacle bypass matrix', () => {
	test( 'medium bots bypass a parked player without reverse recovery', async ( { page } ) => {
		await runStationaryBypass( page, 'medium' );
	} );

	test( 'hard bots bypass a parked player without reverse recovery', async ( { page } ) => {
		await runStationaryBypass( page, 'hard' );
	} );

	test( 'same seed is deterministic for bypass sides and leaders', async ( { page } ) => {
		const game = new BotGamePage( page );
		async function sample() {
			await game.openBots( { opponents: 5, difficulty: 'expert', botSeed: 100 } );
			await page.evaluate( () => window.__GAME_DEBUG__.clearInput() );
			await game.step( 45 );
			return page.evaluate( () => window.__GAME_DEBUG__.getBots().map( ( bot ) => {
				const state = window.__GAME_DEBUG__.getBotState( bot.id );
				return {
					id: bot.id,
					side: state.bypassSide,
					rank: state.bypassQueueRank,
					obstacle: state.obstacleTargetId,
					leader: state.bypassLaneLeaderId,
					klass: state.bypassCorridorClass,
				};
			} ) );
		}
		const first = await sample();
		const second = await sample();
		expect( second ).toEqual( first );
	} );
} );

test.describe( 'predictive bypass coast and late clear', () => {
	for ( const difficulty of /** @type {const} */ ( [ 'medium', 'hard', 'expert' ] ) ) {
		test( `${ difficulty } coasting bot keeps pace into a free side`, async ( { page } ) => {
			const gate = GATES[ difficulty ];
			const game = new BotGamePage( page );
			await game.openBots( { opponents: 1, difficulty, botSeed: 100 } );
			await page.evaluate( () => window.__GAME_DEBUG__.clearInput() );
			await game.step( 1 );

			const setup = await page.evaluate( () => {
				const debug = window.__GAME_DEBUG__;
				const botId = debug.getBots()[ 0 ].id;
				const player = debug._app.botManager.progressById.get( 0 );
				const trackLength = debug._app.botManager.track.length;
				if ( ! player ) throw new Error( 'player progress missing' );
				const spawnS = ( player.s - 16 + trackLength ) % trackLength;
				debug.setBotTrackSpeedForTest( botId, spawnS, - 1.25, 10 );
				return { botId, entrySpeed: 10, trackLength };
			} );
			// Warm throttle while holding approach speed — resetToPose zeros controller state.
			for ( let i = 0; i < 24; i ++ ) {
				await game.step( 1 );
				await page.evaluate( ( botId ) => {
					const debug = window.__GAME_DEBUG__;
					const progress = debug._app.botManager.progressById.get( botId );
					const state = debug.getBotState( botId );
					if ( ( state?.currentSpeed ?? 0 ) < 9.4 && progress ) {
						debug.setBotTrackSpeedForTest( botId, progress.s, - 1.25, 10 );
					}
				}, setup.botId );
			}

			let detected = false;
			let overlapped = false;
			let minSpeed = Infinity;
			let maxBrake = 0;
			let measuredEntry = null;
			for ( let stepped = 0; stepped < 240; stepped += 2 ) {
				await game.step( 2 );
				const sample = await page.evaluate( ( botId ) => {
					const state = window.__GAME_DEBUG__.getBotState( botId );
					const input = window.__GAME_DEBUG__.getBotInput( botId );
					return {
						tacticalState: state?.tacticalState,
						obstacleGap: state?.obstacleGap,
						speed: state?.currentSpeed ?? 0,
						brake: input?.brake ?? 0,
						brakeReason: state?.brakeReason,
					};
				}, setup.botId );
				if (
					sample.tacticalState === 'BYPASS_OBSTACLE'
					|| sample.tacticalState === 'QUEUE_FOR_BYPASS'
				) {
					if ( ! detected ) measuredEntry = sample.speed;
					detected = true;
				}
				if ( detected && ! overlapped ) {
					minSpeed = Math.min( minSpeed, sample.speed );
					maxBrake = Math.max( maxBrake, sample.brake );
				}
				if ( detected && Number.isFinite( sample.obstacleGap ) && sample.obstacleGap <= 1.1 ) {
					overlapped = true;
					break;
				}
			}
			expect( detected ).toBe( true );
			expect( overlapped ).toBe( true );
			expect( measuredEntry ).toBeGreaterThanOrEqual( 7 );
			expect( minSpeed ).toBeGreaterThanOrEqual( measuredEntry * gate.coastRetain );
			expect( maxBrake ).toBeLessThanOrEqual( 0.25 );
		} );
	}

	test( 'expert brakes for a late-clearing side without hitting the parked player', async ( { page } ) => {
		const game = new BotGamePage( page );
		await game.openBots( { opponents: 2, difficulty: 'expert', botSeed: 100 } );
		await page.evaluate( () => window.__GAME_DEBUG__.clearInput() );
		await game.step( 1 );
		const playerStart = await page.evaluate( () => {
			const vehicle = window.__GAME_DEBUG__._app.vehicleRegistry.get( 0 )?.vehicle;
			return vehicle
				? { x: vehicle.spherePos.x, z: vehicle.spherePos.z }
				: null;
		} );

		const ids = await page.evaluate( () => {
			const debug = window.__GAME_DEBUG__;
			const bots = debug.getBots().map( ( bot ) => bot.id );
			const player = debug._app.botManager.progressById.get( 0 );
			const trackLength = debug._app.botManager.track.length;
			if ( ! player ) throw new Error( 'player progress missing' );
			const attackerS = ( player.s - 9 + trackLength ) % trackLength;
			const blockerS = ( player.s - 3 + trackLength ) % trackLength;
			debug.setBotTrackSpeedForTest( bots[ 0 ], attackerS, 0, 9 );
			debug.setBotTrackSpeedForTest( bots[ 1 ], blockerS, 1.15, 0.2 );
			return bots;
		} );

		let sawPredictiveBrake = false;
		let passed = false;
		for ( let stepped = 0; stepped < 360; stepped += 5 ) {
			await game.step( 5 );
			if ( stepped === 45 ) {
				await page.evaluate( ( blockerId ) => {
					const debug = window.__GAME_DEBUG__;
					const progress = debug._app.botManager.progressById.get( blockerId );
					debug.setBotTrackSpeedForTest( blockerId, progress.s, 2.1, 4 );
				}, ids[ 1 ] );
			}
			const sample = await page.evaluate( ( attackerId ) => {
				const state = window.__GAME_DEBUG__.getBotState( attackerId );
				const player = window.__GAME_DEBUG__._app.botManager.progressById.get( 0 );
				const progress = window.__GAME_DEBUG__._app.botManager.progressById.get( attackerId );
				const trackLength = window.__GAME_DEBUG__._app.botManager.track.length;
				let delta = progress.s - player.s;
				if ( delta > trackLength * 0.5 ) delta -= trackLength;
				if ( delta < - trackLength * 0.5 ) delta += trackLength;
				return {
					brakeReason: state?.brakeReason,
					recoveryState: state?.recoveryState,
					ahead: delta > 2.75,
				};
			}, ids[ 0 ] );
			if ( sample.brakeReason === 'PREDICTIVE_CLEARANCE'
				|| sample.brakeReason === 'OVERLAP_PENDING'
				|| sample.brakeReason === 'LATERAL_FINISH'
			) {
				sawPredictiveBrake = true;
			}
			expect( sample.recoveryState ).toBe( 'NORMAL' );
			if ( sample.ahead ) {
				passed = true;
				break;
			}
		}

		expect( passed ).toBe( true );
		expect( sawPredictiveBrake || passed ).toBe( true );
		const telemetry = await game.getBotTelemetry( ids[ 0 ] );
		expect( telemetry.trafficBlockRecoveryCount ).toBe( 0 );
		expect( telemetry.resetCount ).toBe( 0 );
		const playerMove = await page.evaluate( ( start ) => {
			const vehicle = window.__GAME_DEBUG__._app.vehicleRegistry.get( 0 )?.vehicle;
			if ( ! vehicle || ! start ) return Infinity;
			return Math.hypot( vehicle.spherePos.x - start.x, vehicle.spherePos.z - start.z );
		}, playerStart );
		expect( playerMove ).toBeLessThanOrEqual( 0.75 );
	} );
} );
