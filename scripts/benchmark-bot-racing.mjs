import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { BOT_BENCHMARK_REPORT_VERSION, BOT_BUILD_VERSION } from '../js/ai/config/BotConstants.js';
import {
	resolveBotProfile,
	serializeExperimentParams,
	normalizeBotExperiment,
} from '../js/ai/config/BotExperiments.js';

const ROOT = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '..' );
const OUTPUT_DIR = path.join( ROOT, '_benchmark', 'overtaking' );
const EXPERIMENTS_DIR = path.join( OUTPUT_DIR, 'experiments' );
const PORT = Number( process.env.BOT_RACE_PORT ) || 4174;
const BASE_URL = `http://127.0.0.1:${ PORT }`;
const DIFFICULTIES = Object.freeze( [ 'medium', 'hard', 'expert' ] );
const ALL_DIFFICULTIES = Object.freeze( [ 'easy', ...DIFFICULTIES ] );
const DEFAULT_SEEDS = Object.freeze( [ 100, 12345 ] );
const FULL_SEEDS = Object.freeze( [ 7, 100, 2027, 12345, 65537 ] );
const TARGET_LAPS = 3;
const MAX_TICKS = 12_000;
const SAMPLE_TICKS = 5;
const PASS_CLEARANCE = 2.75;
const PASS_CONFIRM_TICKS = 20;
const BEHAVIOR_FILES = Object.freeze( [
	'js/ai/BotSystem.js',
	'js/ai/control/RacingLinePlanner.js',
	'js/ai/config/BotDifficultyProfiles.js',
	'js/ai/config/BotExperiments.js',
	'js/ai/recovery/BotRecoveryController.js',
	'js/ai/recovery/StuckDetector.js',
	'js/ai/tactics/CollisionRiskEvaluator.js',
	'js/ai/tactics/ContactPolicy.js',
	'js/ai/tactics/LocalTrajectoryPlanner.js',
	'js/ai/tactics/OpponentPredictor.js',
	'js/ai/tactics/TacticalController.js',
	'js/ai/tactics/TrafficBlockContext.js',
	'js/ai/tactics/ObstacleBypassCoordinator.js',
	'js/ai/tactics/TrajectoryScorer.js',
] );

function argumentValue( name ) {
	const direct = process.argv.find( ( value ) => value.startsWith( `${ name }=` ) );
	if ( direct ) return direct.slice( name.length + 1 );
	const index = process.argv.indexOf( name );
	return index >= 0 ? process.argv[ index + 1 ] : null;
}

function parseSeedList( raw, fallback ) {
	if ( ! raw ) return [ ...fallback ];
	return raw.split( ',' ).map( ( value ) => Number( value.trim() ) ).filter( Number.isFinite );
}

function parseDifficultyList( raw, fallback ) {
	if ( ! raw ) return [ ...fallback ];
	const values = raw.split( ',' ).map( ( value ) => value.trim().toLowerCase() );
	return values.filter( ( value, index ) => (
		ALL_DIFFICULTIES.includes( value ) && values.indexOf( value ) === index
	) );
}

function parseDifficultyGrid( raw ) {
	if ( ! raw ) return null;
	const values = raw.split( ',' ).map( ( value ) => value.trim().toLowerCase() );
	if (
		values.length === 0
		|| values.length > 5
		|| values.some( ( value ) => ! ALL_DIFFICULTIES.includes( value ) )
	) {
		throw new Error( '--difficulty-grid expects 1-5 comma-separated difficulty ids.' );
	}
	return values;
}

function median( values ) {
	const sorted = values.filter( Number.isFinite ).slice().sort( ( a, b ) => a - b );
	if ( sorted.length === 0 ) return null;
	const middle = Math.floor( sorted.length / 2 );
	return sorted.length % 2 === 0
		? ( sorted[ middle - 1 ] + sorted[ middle ] ) * 0.5
		: sorted[ middle ];
}

function round( value, digits = 4 ) {
	return Number.isFinite( value ) ? Number( value.toFixed( digits ) ) : value;
}

function configuredRaceLaps( targetLaps, difficultyGrid = null ) {
	return difficultyGrid
		? Math.max( 10, targetLaps + 7 )
		: Math.max( 5, targetLaps + 1 );
}

async function behaviorFingerprint() {
	const hash = createHash( 'sha256' );
	for ( const relative of BEHAVIOR_FILES ) {
		hash.update( relative );
		hash.update( await readFile( path.join( ROOT, relative ) ) );
	}
	return hash.digest( 'hex' );
}

async function waitForServer( url, timeoutMs = 30_000 ) {
	const started = Date.now();
	while ( Date.now() - started < timeoutMs ) {
		try {
			const response = await fetch( url );
			if ( response.ok ) return;
		} catch { /* server is still starting */ }
		await new Promise( ( resolve ) => setTimeout( resolve, 100 ) );
	}
	throw new Error( `Timed out waiting for ${ url }.` );
}

async function startServer() {
	const viteBin = path.join( ROOT, 'node_modules', 'vite', 'bin', 'vite.js' );
	const child = spawn( process.execPath, [
		viteBin,
		'--host', '127.0.0.1',
		'--port', String( PORT ),
		'--strictPort',
	], {
		cwd: ROOT,
		stdio: [ 'ignore', 'pipe', 'pipe' ],
		windowsHide: true,
		env: { ...process.env, VITE_HTTPS: '0' },
	} );
	let stderr = '';
	child.stderr.on( 'data', ( chunk ) => { stderr += chunk; } );
	child.on( 'exit', ( code ) => {
		if ( code && code !== 0 ) stderr += `\nVite exited with code ${ code }.`;
	} );
	try {
		await waitForServer( BASE_URL );
	} catch ( error ) {
		child.kill();
		throw new Error( `${ error.message }\n${ stderr }`, { cause: error } );
	}
	return child;
}

async function launchBrowser() {
	const options = {
		headless: true,
		args: [ '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ],
	};
	try {
		return await chromium.launch( options );
	} catch ( error ) {
		if ( ! String( error ).includes( "Executable doesn't exist" ) ) throw error;
		return chromium.launch( { ...options, channel: 'chrome' } );
	}
}

async function runScenario( browser, difficulty, seed, options = {} ) {
	const experiment = options.experiment ?? 'control';
	const targetLaps = options.targetLaps ?? TARGET_LAPS;
	const maxTicks = options.maxTicks ?? MAX_TICKS;
	const context = await browser.newContext( { viewport: { width: 960, height: 540 } } );
	const page = await context.newPage();
	const errors = [];
	page.on( 'console', ( message ) => {
		if ( message.type() === 'error' ) errors.push( message.text() );
	} );
	page.on( 'pageerror', ( error ) => errors.push( error.message ) );
	const difficultyGrid = Array.isArray( options.difficultyGrid )
		? options.difficultyGrid
		: null;
	const raceLaps = configuredRaceLaps( targetLaps, difficultyGrid );
	const opponents = difficultyGrid?.length ?? ( Number.isFinite( options.opponents ) && options.opponents > 0
		? Math.floor( options.opponents )
		: 5 );
	const params = new URLSearchParams( {
		test: '1',
		debug: '1',
		mute: '1',
		seed: '123',
		mode: 'race',
		opponents: String( opponents ),
		botDifficulty: difficulty,
		botSeed: String( seed ),
		botDebug: '0',
		botExperiment: experiment,
		// Measure through lap three while the configured five-lap race keeps
		// the bot alive; this closes the finish/despawn harness race.
		laps: String( raceLaps ),
	} );
	await page.goto( `${ BASE_URL }/?${ params }`, { waitUntil: 'domcontentloaded' } );
	await page.waitForFunction( () => globalThis.__GAME_READY__ === true && globalThis.__GAME_DEBUG__ );
	const playerActive = options.playerActive === true;
	if ( playerActive ) {
		// Active but no steering input — stationary spawn obstacle for bots.6 baselines.
		await page.evaluate( () => globalThis.__GAME_DEBUG__.clearInput() );
	} else {
		await page.evaluate( () => globalThis.__GAME_DEBUG__.setPlayerActiveForTest( false ) );
	}
	if ( difficultyGrid ) {
		const appliedGrid = await page.evaluate( ( value ) => {
			const app = globalThis.__GAME_DEBUG__._app;
			const manager = app.botManager;
			// The public race selector is intentionally capped at five laps. A mixed
			// benchmark needs a longer internal session so the fast Expert is not
			// despawned while the slower profiles reach the measurement lap.
			app.raceSession.totalLaps = value.raceLaps;
			const systems = [ ...manager.systems.entries() ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
			if ( systems.length !== value.difficultyGrid.length ) {
				throw new Error( `Expected ${ value.difficultyGrid.length } bots, got ${ systems.length }.` );
			}
			return systems.map( ( [ id, system ], index ) => {
				system.setDifficulty( value.difficultyGrid[ index ], value.experiment );
				return { id, difficulty: system.profile.id };
			} );
		}, { difficultyGrid, experiment, raceLaps } );
		const actual = appliedGrid.map( ( bot ) => bot.difficulty );
		if ( actual.some( ( value, index ) => value !== difficultyGrid[ index ] ) ) {
			throw new Error( `Mixed difficulty grid was not applied: ${ actual.join( ',' ) }.` );
		}
	}

	const result = await page.evaluate( ( evalOptions ) => {
		const debug = globalThis.__GAME_DEBUG__;
		const manager = debug._app.botManager;
		const ids = debug.getBots().map( ( bot ) => bot.id );
		const focusBotId = evalOptions.difficultyGrid
			? ids[ evalOptions.difficultyGrid.lastIndexOf( 'expert' ) ] ?? null
			: null;
		const trackLength = debug.getTrackNavigation().length;
		const counts = Object.fromEntries( ids.map( ( id ) => [ id, Object.create( null ) ] ) );
		const passAbortReasons = Object.fromEntries( ids.map( ( id ) => [ id, Object.create( null ) ] ) );
		const singleFileTicks = Object.fromEntries( ids.map( ( id ) => [ id, 0 ] ) );
		const orderChanges = Object.fromEntries( ids.map( ( id ) => [ id, 0 ] ) );
		const competitivePasses = Object.fromEntries( ids.map( ( id ) => [ id, 0 ] ) );
		const recoveryPasses = Object.fromEntries( ids.map( ( id ) => [ id, 0 ] ) );
		const timesPassed = Object.fromEntries( ids.map( ( id ) => [ id, 0 ] ) );
		const recentHealthy = Object.fromEntries( ids.map( ( id ) => [ id, [] ] ) );
		const pairs = new Map();
		let initialRanks = null;
		let finalRanks = null;
		let stepped = 0;

		function raceDistance( id ) {
			const progress = manager.progressById.get( id );
			if ( ! progress ) return 0;
			const preStart = ! progress.hasStarted && progress.s > trackLength * 0.5;
			return progress.lap * trackLength + progress.s - ( preStart ? trackLength : 0 );
		}

		function rankMap( states ) {
			return Object.fromEntries( states.slice().sort( ( a, b ) => (
				raceDistance( b.botId ) - raceDistance( a.botId ) || a.botId - b.botId
			) ).map( ( state, index ) => [ state.botId, index + 1 ] ) );
		}

		function isHealthy( state, vehicle, trackWidth ) {
			return state.recoveryState === 'NORMAL'
				&& ( vehicle.headingDot ?? 1 ) > 0.65
				&& Math.abs( vehicle.lateralError ?? 0 ) <= trackWidth;
		}

		function healthyFor( id, lookback = 60 ) {
			const series = recentHealthy[ id ];
			if ( series.length < lookback / evalOptions.sampleTicks ) return false;
			return series.slice( - Math.ceil( lookback / evalOptions.sampleTicks ) ).every( Boolean );
		}

		function updatePair( idA, idB, stateById, byId, trackWidth ) {
			const key = `${ idA }:${ idB }`;
			let pair = pairs.get( key );
			if ( ! pair ) {
				const rankA = initialRanks?.[ idA ];
				const rankB = initialRanks?.[ idB ];
				const startingRelation = Number.isFinite( rankA ) && Number.isFinite( rankB )
					? ( rankA < rankB ? 1 : - 1 )
					: 0;
				pair = { stable: startingRelation, candidate: 0, ticks: 0 };
				pairs.set( key, pair );
			}
			const delta = raceDistance( idA ) - raceDistance( idB );
			const relation = delta > evalOptions.passClearance
				? 1
				: delta < - evalOptions.passClearance ? - 1 : 0;
			if ( relation === 0 ) return;
			if ( pair.stable === 0 ) {
				pair.stable = relation;
				return;
			}
			if ( relation === pair.stable ) {
				pair.candidate = 0;
				pair.ticks = 0;
				return;
			}
			if ( pair.candidate !== relation ) {
				pair.candidate = relation;
				pair.ticks = evalOptions.sampleTicks;
				return;
			}
			pair.ticks += evalOptions.sampleTicks;
			if ( pair.ticks < evalOptions.passConfirmTicks ) return;
			const winner = relation > 0 ? idA : idB;
			const loser = relation > 0 ? idB : idA;
			orderChanges[ winner ] ++;
			timesPassed[ loser ] ++;
			const winnerState = stateById.get( winner );
			const loserState = stateById.get( loser );
			const winnerVehicle = byId.get( winner );
			const loserVehicle = byId.get( loser );
			const bothHealthy = healthyFor( winner ) && healthyFor( loser );
			const sideBySide = winnerVehicle && loserVehicle
				&& Math.abs( winnerVehicle.lateralError - loserVehicle.lateralError ) < 2.2
				&& Math.abs( raceDistance( winner ) - raceDistance( loser ) )
					<= ( ( winnerVehicle.length + loserVehicle.length ) * 0.55 + 2 );
			const attacking = winnerState
				&& ( winnerState.passTargetId === loser || winnerState.contactTargetId === loser );
			if ( bothHealthy && ( attacking || sideBySide ) ) {
				competitivePasses[ winner ] ++;
				debug._app.botManager.telemetry.get( winner )?.noteCompetitivePass?.( loser, stepped );
			} else if (
				! healthyFor( loser )
				|| ( loserState && loserState.recoveryState !== 'NORMAL' )
				|| ( loserVehicle && Math.abs( loserVehicle.lateralError ) > trackWidth )
			) {
				recoveryPasses[ winner ] ++;
			}
			pair.stable = relation;
			pair.candidate = 0;
			pair.ticks = 0;
		}

		while ( stepped < evalOptions.maxTicks ) {
			debug.step( evalOptions.sampleTicks );
			stepped += evalOptions.sampleTicks;
			const states = ids.map( ( id ) => debug.getBotState( id ) );
			if ( ! manager.lastSnapshot?.vehicles ) {
				throw new Error(
					'BotManager.lastSnapshot is null after step — ensure mode=race and opponents>0',
				);
			}
			const vehicles = manager.lastSnapshot.vehicles.filter( ( vehicle ) => ids.includes( vehicle.id ) );
			const byId = new Map( vehicles.map( ( vehicle ) => [ vehicle.id, vehicle ] ) );
			const stateById = new Map( states.map( ( state ) => [ state.botId, state ] ) );
			const trackWidth = Math.min(
				debug.getTrackNavigation().halfWidth ?? 3.2,
				3.2,
			);
			if ( ! initialRanks ) initialRanks = rankMap( states );
			finalRanks = rankMap( states );

			for ( const state of states ) {
				if ( state.abortedPassTargetId != null ) {
					const reason = state.pressureAbortReason ?? 'UNKNOWN';
					passAbortReasons[ state.botId ][ reason ] = (
						passAbortReasons[ state.botId ][ reason ] ?? 0
					) + 1;
				}
				counts[ state.botId ][ state.tacticalState ] = (
					counts[ state.botId ][ state.tacticalState ] ?? 0
				) + evalOptions.sampleTicks;
				const self = byId.get( state.botId );
				recentHealthy[ state.botId ].push( self ? isHealthy( state, self, trackWidth ) : false );
				if ( recentHealthy[ state.botId ].length > 24 ) recentHealthy[ state.botId ].shift();
				const selfDistance = raceDistance( state.botId );
				let nearest = null;
				let nearestGap = Infinity;
				for ( const opponentId of ids ) {
					if ( opponentId === state.botId ) continue;
					const gap = raceDistance( opponentId ) - selfDistance;
					if ( gap > 0 && gap < nearestGap ) {
						nearestGap = gap;
						nearest = opponentId;
					}
				}
				const ahead = byId.get( nearest );
				if (
					self && ahead
					&& nearestGap <= 12
					&& Math.abs( self.lateralError - ahead.lateralError ) < 0.8
					&& ( state.tacticalState === 'FOLLOW' || state.tacticalState === 'AVOID_COLLISION' )
				) {
					singleFileTicks[ state.botId ] += evalOptions.sampleTicks;
				}
			}

			for ( let a = 0; a < ids.length; a ++ ) {
				for ( let b = a + 1; b < ids.length; b ++ ) {
					updatePair( ids[ a ], ids[ b ], stateById, byId, trackWidth );
				}
			}
			const focusState = focusBotId === null
				? null
				: states.find( ( state ) => state.botId === focusBotId );
			if (
				focusState
					? focusState.lap >= evalOptions.targetLaps
					: states.every( ( state ) => state.lap >= evalOptions.targetLaps )
			) break;
		}

		const bots = debug.getBots();
		return {
			stepped,
			trackHash: debug.getTrackNavigation().hash,
			stateHash: debug.getBotStateHash()?.current ?? null,
			bots: bots.map( ( bot ) => {
				const telemetry = debug.getBotTelemetry( bot.id );
				const stateCounts = counts[ bot.id ];
				const samples = Object.values( stateCounts ).reduce( ( sum, value ) => sum + value, 0 );
				const shares = Object.fromEntries( Object.entries( stateCounts ).map( ( [ state, value ] ) => (
					[ state, value / samples ]
				) ) );
				return {
					id: bot.id,
					difficulty: bot.difficulty,
					modelId: bot.modelId,
					seed: bot.seed,
					initialRank: initialRanks[ bot.id ],
					finalRank: finalRanks[ bot.id ],
					lapTimes: telemetry.lapTimes,
					fastestFlyingLap: telemetry.lapTimes.length > 1
						? Math.min( ...telemetry.lapTimes.slice( 1, 3 ) )
						: null,
					overtakeAttempts: telemetry.overtakeAttempts,
					reportedCompletedOvertakes: telemetry.completedOvertakes,
					abortedOvertakes: telemetry.abortedOvertakes,
					passAbortReasons: passAbortReasons[ bot.id ],
					passCompletionRate: telemetry.passCompletionRate,
					orderChanges: orderChanges[ bot.id ],
					competitivePasses: competitivePasses[ bot.id ],
					recoveryPasses: recoveryPasses[ bot.id ],
					confirmedPasses: competitivePasses[ bot.id ],
					timesPassed: timesPassed[ bot.id ],
					contactCount: telemetry.contactCount,
					contactEpisodes: telemetry.contactEpisodes,
					controlledContactEpisodes: telemetry.controlledContactEpisodes,
					contactAssistedAiCompletions: telemetry.contactAssistedAiCompletions,
					contactAssistedOvertakes: telemetry.contactAssistedOvertakes,
					pressureAttempts: telemetry.pressureAttempts,
					pressureCompletions: telemetry.pressureCompletions,
					productiveCompetitiveContacts: telemetry.productiveCompetitiveContacts,
					productiveContacts: telemetry.productiveContacts,
					harmfulContacts: telemetry.harmfulContacts,
					longestContactTime: telemetry.longestContactTime,
					longestControlledContact: telemetry.longestControlledContact,
					sideBySideTime: telemetry.sideBySideTime,
					stalledPassTime: telemetry.stalledPassTime,
					recoveryCount: telemetry.recoveryCount,
					recoveryByReason: telemetry.recoveryByReason,
					medianRecoveryTime: telemetry.medianRecoveryTime,
					p95RecoveryTime: telemetry.p95RecoveryTime,
					maxRecoveryTime: telemetry.maxRecoveryTime,
					medianDetectToStableMotion: telemetry.medianDetectToStableMotion,
					p95DetectToStableMotion: telemetry.p95DetectToStableMotion,
					resetCount: telemetry.resetCount,
					errorCount: telemetry.errorCount,
					offTrackTime: telemetry.offTrackTime,
					coastEpisodes: telemetry.coastEpisodes,
					coastDurations: telemetry.coastDurations,
					coastTimeByReason: telemetry.coastTimeByReason,
					singleFileTime: singleFileTicks[ bot.id ] / 60,
					tacticalTimes: {
						follow: telemetry.followTime,
						overtake: telemetry.overtakeTime,
						avoidCollision: telemetry.avoidCollisionTime,
						defense: telemetry.defenseTime,
						singleFile: telemetry.singleFileTime,
						bypass: telemetry.bypassTime,
						queuedBypass: telemetry.queuedBypassTime,
					},
					bypassAttempts: telemetry.bypassAttempts,
					completedBypasses: telemetry.completedBypasses,
					abortedBypasses: telemetry.abortedBypasses,
					bypassTime: telemetry.bypassTime,
					queuedBypassTime: telemetry.queuedBypassTime,
					trafficBlockRecoveryCount: telemetry.trafficBlockRecoveryCount,
					backwardDistanceWhileTrafficBlocked: telemetry.backwardDistanceWhileTrafficBlocked,
					stationaryTargetContacts: telemetry.stationaryTargetContacts,
					stationaryPressureContacts: telemetry.stationaryPressureContacts,
					stationaryTargetMaxDisplacement: telemetry.stationaryTargetMaxDisplacement,
					firstBypassDecisionTime: telemetry.firstBypassDecisionTime,
					firstBypassPassTime: telemetry.firstBypassPassTime,
					minApproachSpeed: telemetry.minApproachSpeed,
					speedAtObstacleOverlap: telemetry.speedAtObstacleOverlap,
					firstBrakeGap: telemetry.firstBrakeGap,
					brakeTimeBeforePass: telemetry.brakeTimeBeforePass,
					waitBehindObstacleTime: telemetry.waitBehindObstacleTime,
					waitBehindLaneLeaderTime: telemetry.waitBehindLaneLeaderTime,
					stateShares: shares,
				};
			} ),
		};
	}, {
		targetLaps,
		maxTicks,
		sampleTicks: SAMPLE_TICKS,
		passClearance: PASS_CLEARANCE,
		passConfirmTicks: PASS_CONFIRM_TICKS,
		difficultyGrid,
	} );
	result.difficulty = difficultyGrid ? 'mixed' : difficulty;
	result.difficultyGrid = difficultyGrid ? [ ...difficultyGrid ] : null;
	result.seed = seed;
	result.experiment = experiment;
	result.errors = errors;
	await context.close();
	return result;
}

function aggregateScenarios( scenarios, difficulties = DIFFICULTIES ) {
	return Object.fromEntries( difficulties.map( ( difficulty ) => {
		const bots = scenarios.filter( ( scenario ) => scenario.difficulty === difficulty )
			.flatMap( ( scenario ) => scenario.bots );
		const attempts = bots.reduce( ( sum, bot ) => sum + bot.overtakeAttempts, 0 );
		const orderChangeCount = bots.reduce( ( sum, bot ) => sum + ( bot.orderChanges ?? 0 ), 0 );
		const competitivePassCount = bots.reduce( ( sum, bot ) => sum + ( bot.competitivePasses ?? 0 ), 0 );
		const recoveryPassCount = bots.reduce( ( sum, bot ) => sum + ( bot.recoveryPasses ?? 0 ), 0 );
		const contactEpisodes = bots.reduce( ( sum, bot ) => sum + ( bot.contactEpisodes ?? 0 ), 0 );
		const harmfulContacts = bots.reduce( ( sum, bot ) => sum + ( bot.harmfulContacts ?? 0 ), 0 );
		const p95Values = bots.map( ( bot ) => bot.p95RecoveryTime ).filter( Number.isFinite );
		const stableMotion = bots.map( ( bot ) => bot.medianDetectToStableMotion ).filter( Number.isFinite );
		return [ difficulty, {
			botRuns: bots.length,
			medianFastestFlyingLap: round( median( bots.map( ( bot ) => bot.fastestFlyingLap ) ) ),
			overtakeAttempts: attempts,
			orderChanges: orderChangeCount,
			competitivePasses: competitivePassCount,
			recoveryPasses: recoveryPassCount,
			confirmedPasses: competitivePassCount,
			passCompletionRate: round( attempts > 0 ? competitivePassCount / attempts : 0 ),
			contactCount: bots.reduce( ( sum, bot ) => sum + bot.contactCount, 0 ),
			contactEpisodes,
			controlledContactEpisodes: bots.reduce( ( sum, bot ) => sum + ( bot.controlledContactEpisodes ?? 0 ), 0 ),
			contactAssistedAiCompletions: bots.reduce( ( sum, bot ) => sum + ( bot.contactAssistedAiCompletions ?? 0 ), 0 ),
			contactAssistedOvertakes: bots.reduce( ( sum, bot ) => sum + ( bot.contactAssistedOvertakes ?? 0 ), 0 ),
			pressureAttempts: bots.reduce( ( sum, bot ) => sum + ( bot.pressureAttempts ?? 0 ), 0 ),
			pressureCompletions: bots.reduce( ( sum, bot ) => sum + ( bot.pressureCompletions ?? 0 ), 0 ),
			productiveCompetitiveContacts: bots.reduce( ( sum, bot ) => sum + ( bot.productiveCompetitiveContacts ?? 0 ), 0 ),
			productiveContacts: bots.reduce( ( sum, bot ) => sum + ( bot.productiveContacts ?? 0 ), 0 ),
			harmfulContacts,
			harmfulContactRate: round( contactEpisodes > 0 ? harmfulContacts / contactEpisodes : 0 ),
			longestContactTime: round( Math.max( 0, ...bots.map( ( bot ) => bot.longestContactTime ?? 0 ) ) ),
			longestControlledContact: round( Math.max(
				0,
				...bots.map( ( bot ) => bot.longestControlledContact ?? 0 ),
			) ),
			sideBySideTime: round( bots.reduce( ( sum, bot ) => sum + ( bot.sideBySideTime ?? 0 ), 0 ) ),
			stalledPassTime: round( bots.reduce( ( sum, bot ) => sum + ( bot.stalledPassTime ?? 0 ), 0 ) ),
			recoveryCount: bots.reduce( ( sum, bot ) => sum + bot.recoveryCount, 0 ),
			medianRecoveryTime: round( median( bots.map( ( bot ) => bot.medianRecoveryTime ) ) ),
			p95RecoveryTime: round( median( p95Values ) ),
			maxRecoveryTime: round( Math.max( 0, ...bots.map( ( bot ) => bot.maxRecoveryTime ?? 0 ) ) ),
			medianDetectToStableMotion: round( median( stableMotion ) ),
			p95DetectToStableMotion: round( median( bots.map( ( bot ) => bot.p95DetectToStableMotion ).filter( Number.isFinite ) ) ),
			resetCount: bots.reduce( ( sum, bot ) => sum + bot.resetCount, 0 ),
			errorCount: bots.reduce( ( sum, bot ) => sum + ( bot.errorCount ?? 0 ), 0 ),
			singleFileTime: round( bots.reduce( ( sum, bot ) => sum + bot.singleFileTime, 0 ) ),
			bypassAttempts: bots.reduce( ( sum, bot ) => sum + ( bot.bypassAttempts ?? 0 ), 0 ),
			completedBypasses: bots.reduce( ( sum, bot ) => sum + ( bot.completedBypasses ?? 0 ), 0 ),
			trafficBlockRecoveryCount: bots.reduce( ( sum, bot ) => sum + ( bot.trafficBlockRecoveryCount ?? 0 ), 0 ),
			stationaryTargetContacts: bots.reduce( ( sum, bot ) => sum + ( bot.stationaryTargetContacts ?? 0 ), 0 ),
			stationaryPressureContacts: bots.reduce( ( sum, bot ) => sum + ( bot.stationaryPressureContacts ?? 0 ), 0 ),
			stationaryTargetMaxDisplacement: round( Math.max(
				0,
				...bots.map( ( bot ) => bot.stationaryTargetMaxDisplacement ?? 0 ),
			) ),
			medianFirstBypassDecisionTime: round( median(
				bots.map( ( bot ) => bot.firstBypassDecisionTime ).filter( Number.isFinite ),
			) ),
			medianFirstBypassPassTime: round( median(
				bots.map( ( bot ) => bot.firstBypassPassTime ).filter( Number.isFinite ),
			) ),
			stateHash: scenarios.filter( ( scenario ) => scenario.difficulty === difficulty )
				.map( ( scenario ) => scenario.stateHash )
				.join( '|' ),
		} ];
	} ) );
}

function evaluateDifficultyV2( scenarios, aggregate, family ) {
	const expertScenarios = scenarios.filter( ( scenario ) => scenario.difficulty === 'expert' );
	const expertBots = expertScenarios.flatMap( ( scenario ) => scenario.bots );
	if ( expertBots.length === 0 ) {
		return { status: 'NOT_EVALUATED', reason: 'Expert was not selected.' };
	}

	if ( family === 'solo' ) {
		const seedResults = expertScenarios.map( ( scenario ) => ( {
			seed: scenario.seed,
			bestOfTwoFlyingLaps: scenario.bots[ 0 ]?.fastestFlyingLap ?? null,
		} ) );
		const results = seedResults.map( ( result ) => result.bestOfTwoFlyingLaps )
			.filter( Number.isFinite );
		const medianResult = median( results );
		const maximumResult = results.length > 0 ? Math.max( ...results ) : null;
		const gates = {
			allFiveSeedsMeasured: expertScenarios.length === FULL_SEEDS.length,
			medianPace: medianResult !== null && medianResult >= 8.35 && medianResult <= 8.65,
			maximumPace: maximumResult !== null && maximumResult <= 8.75,
			zeroResets: expertBots.every( ( bot ) => bot.resetCount === 0 ),
			zeroRecoveries: expertBots.every( ( bot ) => bot.recoveryCount === 0 ),
			zeroOffTrack: expertBots.every( ( bot ) => bot.offTrackTime === 0 ),
		};
		return {
			status: Object.values( gates ).every( Boolean ) ? 'PASS' : 'FAIL',
			seedResults,
			medianBestOfTwoFlyingLaps: round( medianResult ),
			maximumBestOfTwoFlyingLaps: round( maximumResult ),
			gates,
		};
	}

	const expert = aggregate.expert;
	const seedsWithConfirmedPass = expertScenarios.filter( ( scenario ) => (
		scenario.bots.some( ( bot ) => ( bot.confirmedPasses ?? 0 ) > 0 )
	) ).length;
	const harmfulControlledRate = expert.controlledContactEpisodes > 0
		? expert.harmfulContacts / expert.controlledContactEpisodes
		: 0;
	const gates = {
		confirmedPasses: expert.confirmedPasses >= 10,
		seedCoverage: seedsWithConfirmedPass >= 4,
		attemptSuccessRate: expert.passCompletionRate >= 0.05,
		contactAssistedOvertake: expert.contactAssistedOvertakes >= 1,
		harmfulControlledContactRate: harmfulControlledRate <= 0.1,
		controlledContactDuration: expert.longestControlledContact <= 0.4,
		zeroStationaryPressureContacts: expert.stationaryPressureContacts === 0,
		zeroResets: expert.resetCount === 0,
	};
	return {
		status: Object.values( gates ).every( Boolean ) ? 'PASS' : 'FAIL',
		seedsWithConfirmedPass,
		harmfulControlledContactRate: round( harmfulControlledRate ),
		gates,
		requiresControlComparison: {
			stuckTimeReduction: 'NOT_EVALUATED_IN_SINGLE_REPORT',
			trafficPaceVsSolo: 'NOT_EVALUATED_IN_SINGLE_REPORT',
		},
	};
}

function evaluateMixedDifficultyV2( scenarios, difficultyGrid ) {
	const expertRuns = scenarios.map( ( scenario ) => ( {
		seed: scenario.seed,
		bot: scenario.bots.find( ( bot ) => bot.difficulty === 'expert' ) ?? null,
	} ) );
	const experts = expertRuns.map( ( run ) => run.bot ).filter( Boolean );
	const attempts = experts.reduce( ( sum, bot ) => sum + bot.overtakeAttempts, 0 );
	const confirmedPasses = experts.reduce( ( sum, bot ) => sum + bot.confirmedPasses, 0 );
	const orderChanges = experts.reduce( ( sum, bot ) => sum + bot.orderChanges, 0 );
	const contactAssistedOvertakes = experts.reduce(
		( sum, bot ) => sum + bot.contactAssistedOvertakes,
		0,
	);
	const harmfulContacts = experts.reduce( ( sum, bot ) => sum + bot.harmfulContacts, 0 );
	const controlledEpisodes = experts.reduce(
		( sum, bot ) => sum + bot.controlledContactEpisodes,
		0,
	);
	const harmfulControlledRate = controlledEpisodes > 0
		? harmfulContacts / controlledEpisodes
		: 0;
	const seedsWithConfirmedPass = expertRuns.filter( ( run ) => (
		( run.bot?.confirmedPasses ?? 0 ) > 0
	) ).length;
	const seedsWithStableOvertake = expertRuns.filter( ( run ) => (
		( run.bot?.orderChanges ?? 0 ) > 0
	) ).length;
	const seedsImprovingRank = expertRuns.filter( ( run ) => (
		Number.isFinite( run.bot?.initialRank )
		&& Number.isFinite( run.bot?.finalRank )
		&& run.bot.finalRank < run.bot.initialRank
	) ).length;
	const gates = {
		exactDifficultyGrid: scenarios.every( ( scenario ) => (
			scenario.bots.map( ( bot ) => bot.difficulty ).join( ',' ) === difficultyGrid.join( ',' )
		) ),
		allFiveSeedsMeasured: scenarios.length === FULL_SEEDS.length,
		expertStartsLast: experts.length === scenarios.length
			&& experts.every( ( bot ) => bot.initialRank === difficultyGrid.length ),
		stableOvertakes: orderChanges >= 10,
		stableSeedCoverage: seedsWithStableOvertake >= 4,
		healthyPassCoverage: seedsWithConfirmedPass >= 4,
		attemptSuccessRate: attempts > 0 && confirmedPasses / attempts >= 0.05,
		expertImprovesRank: seedsImprovingRank >= 4,
		contactAssistedOvertake: contactAssistedOvertakes >= 1,
		harmfulControlledContactRate: harmfulControlledRate <= 0.1,
		zeroResets: experts.every( ( bot ) => bot.resetCount === 0 ),
		zeroRecoveries: experts.every( ( bot ) => bot.recoveryCount === 0 ),
		zeroOffTrack: experts.every( ( bot ) => bot.offTrackTime === 0 ),
	};
	return {
		status: Object.values( gates ).every( Boolean ) ? 'PASS' : 'FAIL',
		difficultyGrid,
		expert: {
			attempts,
			stableOvertakes: orderChanges,
			healthyCompetitivePasses: confirmedPasses,
			passCompletionRate: round( attempts > 0 ? confirmedPasses / attempts : 0 ),
			contactAssistedOvertakes,
			seedsWithConfirmedPass,
			seedsWithStableOvertake,
			seedsImprovingRank,
			seedResults: expertRuns.map( ( run ) => ( {
				seed: run.seed,
				initialRank: run.bot?.initialRank ?? null,
				finalRank: run.bot?.finalRank ?? null,
				attempts: run.bot?.overtakeAttempts ?? 0,
				healthyCompetitivePasses: run.bot?.confirmedPasses ?? 0,
				stableOvertakes: run.bot?.orderChanges ?? 0,
				recoveries: run.bot?.recoveryCount ?? 0,
				resets: run.bot?.resetCount ?? 0,
			} ) ),
		},
		harmfulControlledContactRate: round( harmfulControlledRate ),
		gates,
	};
}

function comparisonRows( before, after ) {
	return DIFFICULTIES.map( ( difficulty ) => {
		const baseline = before.aggregate[ difficulty ];
		const current = after.aggregate[ difficulty ];
		const passTarget = Math.max(
			baseline.confirmedPasses + 3,
			Math.ceil( baseline.confirmedPasses * 1.35 ),
		);
		return {
			difficulty,
			before: baseline,
			after: current,
			targets: {
				confirmedPasses: passTarget,
				maxSingleFileTime: round( baseline.singleFileTime * 0.7 ),
				maxMedianFastestFlyingLap: round( baseline.medianFastestFlyingLap * 1.05 ),
				maxContacts: baseline.contactCount,
				maxRecoveries: baseline.recoveryCount,
			},
			pass: {
				confirmedPasses: current.confirmedPasses >= passTarget,
				singleFileTime: current.singleFileTime <= baseline.singleFileTime * 0.7,
				pace: current.medianFastestFlyingLap <= baseline.medianFastestFlyingLap * 1.05,
				contacts: current.contactCount <= baseline.contactCount,
				recoveries: current.recoveryCount <= baseline.recoveryCount,
				resets: current.resetCount === 0,
			},
		};
	} );
}

function markdownComparison( before, after, rows ) {
	const lines = [
		'# Bot overtaking comparison',
		'',
		`Before behavior fingerprint: \`${ before.behaviorFingerprint }\``,
		'',
		`After behavior fingerprint: \`${ after.behaviorFingerprint }\``,
		'',
		'| Difficulty | Confirmed passes | Single-file time | Median fastest flying lap | Contacts | Recoveries | Resets |',
		'|---|---:|---:|---:|---:|---:|---:|',
	];
	for ( const row of rows ) {
		lines.push( `| ${ row.difficulty } | ${ row.before.confirmedPasses } → ${ row.after.confirmedPasses } | ${ row.before.singleFileTime } → ${ row.after.singleFileTime } s | ${ row.before.medianFastestFlyingLap } → ${ row.after.medianFastestFlyingLap } s | ${ row.before.contactCount } → ${ row.after.contactCount } | ${ row.before.recoveryCount } → ${ row.after.recoveryCount } | ${ row.before.resetCount } → ${ row.after.resetCount } |` );
	}
	lines.push( '', '## Per bot', '' );
	for ( const difficulty of DIFFICULTIES ) {
		lines.push(
			`### ${ difficulty }`,
			'',
			'| Seed | Bot | Lap times before → after | Best flying | Rank before / after | Attempts | Confirmed passes | Aborts | Contacts | Recoveries | Resets | After tactical share |',
			'|---:|---:|---|---:|---|---:|---:|---:|---:|---:|---:|---|',
		);
		const afterScenarios = after.scenarios.filter( ( scenario ) => (
			scenario.difficulty === difficulty
		) ).sort( ( a, b ) => a.seed - b.seed );
		for ( const afterScenario of afterScenarios ) {
			const beforeScenario = before.scenarios.find( ( scenario ) => (
				scenario.difficulty === difficulty && scenario.seed === afterScenario.seed
			) );
			for ( const current of afterScenario.bots ) {
				const baseline = beforeScenario?.bots.find( ( bot ) => bot.id === current.id );
				const beforeLaps = baseline?.lapTimes.map( ( value ) => round( value, 2 ) ).join( ', ' ) ?? '—';
				const afterLaps = current.lapTimes.map( ( value ) => round( value, 2 ) ).join( ', ' );
				const overtakeShare = ( current.stateShares.OVERTAKE_LEFT ?? 0 )
					+ ( current.stateShares.OVERTAKE_RIGHT ?? 0 );
				const shares = [
					`F ${ round( ( current.stateShares.FOLLOW ?? 0 ) * 100, 1 ) }%`,
					`O ${ round( overtakeShare * 100, 1 ) }%`,
					`A ${ round( ( current.stateShares.AVOID_COLLISION ?? 0 ) * 100, 1 ) }%`,
					`D ${ round( ( current.stateShares.DEFEND ?? 0 ) * 100, 1 ) }%`,
				].join( ' / ' );
				lines.push( `| ${ afterScenario.seed } | ${ current.id } | ${ beforeLaps} → ${ afterLaps } | ${ round( baseline?.fastestFlyingLap, 2 ) } → ${ round( current.fastestFlyingLap, 2 ) } | ${ baseline?.initialRank }→${ baseline?.finalRank } / ${ current.initialRank }→${ current.finalRank } | ${ baseline?.overtakeAttempts }→${ current.overtakeAttempts } | ${ baseline?.confirmedPasses }→${ current.confirmedPasses } | ${ baseline?.abortedOvertakes ?? '—' }→${ current.abortedOvertakes } | ${ baseline?.contactCount }→${ current.contactCount } | ${ baseline?.recoveryCount }→${ current.recoveryCount } | ${ baseline?.resetCount }→${ current.resetCount } | ${ shares } |` );
			}
		}
		lines.push( '' );
	}
	lines.push( '', '## Acceptance', '' );
	for ( const row of rows ) {
		const passed = Object.values( row.pass ).every( Boolean );
		lines.push( `- **${ row.difficulty }**: ${ passed ? 'PASS' : 'NEEDS TUNING' } — ${ JSON.stringify( row.pass ) }` );
	}
	return `${ lines.join( '\n' ) }\n`;
}

async function writeComparison() {
	const before = JSON.parse( await readFile( path.join( OUTPUT_DIR, 'before.json' ), 'utf8' ) );
	const after = JSON.parse( await readFile( path.join( OUTPUT_DIR, 'after.json' ), 'utf8' ) );
	const rows = comparisonRows( before, after );
	const comparison = {
		version: BOT_BENCHMARK_REPORT_VERSION,
		beforeFingerprint: before.behaviorFingerprint,
		afterFingerprint: after.behaviorFingerprint,
		rows,
		pass: rows.every( ( row ) => Object.values( row.pass ).every( Boolean ) ),
	};
	await writeFile(
		path.join( OUTPUT_DIR, 'comparison.json' ),
		`${ JSON.stringify( comparison, null, 2 ) }\n`,
	);
	await writeFile(
		path.join( OUTPUT_DIR, 'comparison.md' ),
		markdownComparison( before, after, rows ),
	);
	console.log( JSON.stringify( comparison, null, 2 ) );
	return comparison;
}

await mkdir( OUTPUT_DIR, { recursive: true } );
await mkdir( EXPERIMENTS_DIR, { recursive: true } );
if ( process.argv.includes( '--compare' ) ) {
	await writeComparison();
} else {
	const experiment = normalizeBotExperiment(
		argumentValue( '--experiment' ) ?? 'control',
		{ testMode: true },
	);
	const screening = process.argv.includes( '--screening' );
	const playerActive = process.argv.includes( '--player-active' );
	const family = argumentValue( '--family' )
		?? ( playerActive ? 'stationary-player-race' : 'overtaking' );
	const seeds = parseSeedList(
		argumentValue( '--seeds' ),
		screening ? [ 100 ] : ( argumentValue( '--full' ) !== null || process.argv.includes( '--full' )
			? FULL_SEEDS
			: DEFAULT_SEEDS ),
	);
	const targetLaps = Number( argumentValue( '--laps' ) ?? ( screening ? 2 : TARGET_LAPS ) );
	const label = argumentValue( '--label' ) ?? ( experiment === 'control' ? 'after' : experiment );
	const difficultyGrid = parseDifficultyGrid( argumentValue( '--difficulty-grid' ) );
	const opponents = difficultyGrid?.length ?? Number( argumentValue( '--opponents' ) ?? 5 );
	const difficulties = difficultyGrid
		? [ 'mixed' ]
		: parseDifficultyList( argumentValue( '--difficulties' ), DIFFICULTIES );
	if ( difficulties.length === 0 ) throw new Error( 'No valid --difficulties were selected.' );
	const writeLegacy = experiment === 'control'
		&& ( label === 'before' || label === 'after' )
		&& ! process.argv.includes( '--experiments-dir' )
		&& ! playerActive
		&& family === 'overtaking'
		&& opponents === 5;

	const familyDir = family === 'overtaking'
		? EXPERIMENTS_DIR
		: family === 'solo'
			? path.join( ROOT, '_benchmark', 'solo' )
			: path.join( OUTPUT_DIR, family );
	await mkdir( familyDir, { recursive: true } );

	const server = await startServer();
	let browser = null;
	try {
		browser = await launchBrowser();
		const scenarios = [];
		for ( const difficulty of difficulties ) {
			for ( const seed of seeds ) {
				const bootDifficulty = difficultyGrid ? 'expert' : difficulty;
				const gridLabel = difficultyGrid ? ` grid=${ difficultyGrid.join( ',' ) }` : '';
				console.log( `Measuring ${ family } ${ experiment } ${ difficulty } seed ${ seed } (${ targetLaps } laps, opponents=${ opponents })${ gridLabel}...` );
				scenarios.push( await runScenario( browser, bootDifficulty, seed, {
					experiment,
					targetLaps,
					playerActive,
					opponents,
					difficultyGrid,
				} ) );
			}
		}
		const parameterDifficulties = difficultyGrid
			? [ ...new Set( difficultyGrid ) ]
			: difficulties;
		const experimentParams = Object.fromEntries( parameterDifficulties.map( ( difficulty ) => [
			difficulty,
			serializeExperimentParams( resolveBotProfile( difficulty, experiment, { testMode: true } ) ),
		] ) );
		const aggregate = aggregateScenarios( scenarios, difficulties );
		const report = {
			version: BOT_BENCHMARK_REPORT_VERSION,
			label,
			experiment,
			family,
			buildVersion: BOT_BUILD_VERSION,
			generatedAt: new Date().toISOString(),
			behaviorFingerprint: await behaviorFingerprint(),
			experimentParams,
			configuration: {
				family,
				difficulties,
				difficultyGrid,
				seeds,
				botCount: opponents,
				targetLaps,
				raceLaps: configuredRaceLaps( targetLaps, difficultyGrid ),
				measurementStopsAtLap: targetLaps,
				measurementFocus: difficultyGrid ? 'expert' : 'all-bots',
				maxTicks: MAX_TICKS,
				sampleTicks: SAMPLE_TICKS,
				fixedDeltaSeconds: 1 / 60,
				passClearance: PASS_CLEARANCE,
				passConfirmTicks: PASS_CONFIRM_TICKS,
				playerActive,
				stretchGoals: { confirmedPasses: { medium: 30, hard: 33, expert: 14 } },
			},
			scenarios,
			aggregate,
			acceptance: experiment === 'difficulty-v2' || experiment === 'control'
				? difficultyGrid
					? evaluateMixedDifficultyV2( scenarios, difficultyGrid )
					: evaluateDifficultyV2( scenarios, aggregate, family )
				: null,
		};
		const stamp = new Date().toISOString().replace( /[:.]/g, '-' );
		const outputPath = writeLegacy
			? path.join( OUTPUT_DIR, `${ label }.json` )
			: path.join( familyDir, `${ experiment }-${ stamp }.json` );
		await writeFile( outputPath, `${ JSON.stringify( report, null, 2 ) }\n` );
		console.log( `Wrote ${ outputPath }` );
		console.log( JSON.stringify( report.aggregate, null, 2 ) );
		if ( scenarios.some( ( scenario ) => scenario.errors.length > 0 ) ) process.exitCode = 1;
	} finally {
		await browser?.close().catch( () => {} );
		server.kill();
	}
	if ( writeLegacy && label === 'after' && existsSync( path.join( OUTPUT_DIR, 'before.json' ) ) ) {
		await writeComparison();
	}
}
