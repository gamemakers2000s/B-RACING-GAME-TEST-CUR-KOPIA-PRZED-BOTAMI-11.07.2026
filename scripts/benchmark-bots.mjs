import { mkdir, writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { BotSystem } from '../js/ai/BotSystem.js';
import { buildTrackNavigation } from '../js/ai/track/TrackNavigationBuilder.js';
import { BOT_TRACK_FIXTURES } from '../tests/fixtures/botTracks.js';

const BOT_COUNT = 5;
const WARMUP_TICKS = 120;
const MEASURED_TICKS = 1200;
const FIXED_DELTA_SECONDS = 1 / 60;
const MAX_AVERAGE_DECISION_MS = 20;

const buildStarted = performance.now();
const track = buildTrackNavigation( BOT_TRACK_FIXTURES.enduranceLoop, { useCache: false } );
const trackBuildMs = performance.now() - buildStarted;
const systems = Array.from( { length: BOT_COUNT }, ( _, index ) => new BotSystem( {
	botId: 1001 + index,
	seed: 100 + index * 7919,
	difficulty: 'medium',
	track,
} ) );

function vehicleAt( id, s, offset, speed ) {
	const point = track.sampleAtS( s, offset );
	return {
		id,
		position: { ...point.position, y: 0.5 },
		rotation: { x: 0, y: 0, z: 0, w: 1 },
		velocity: {
			x: point.tangent.x * speed,
			y: 0,
			z: point.tangent.z * speed,
		},
		angularVelocity: { x: 0, y: 0, z: 0 },
		forward: point.tangent,
		speed,
		trackS: point.s,
		trackProgress: point.s / track.length,
		lateralError: offset,
		headingDot: 1,
		pathCursor: point.index,
		lap: 0,
		width: 1.15,
		length: 2.2,
		isBot: id !== 0,
		isActive: true,
		contacts: 0,
	};
}

let snapshotBuildMs = 0;
let botDecisionMs = 0;
let decisionCount = 0;
for ( let tick = 1; tick <= WARMUP_TICKS + MEASURED_TICKS; tick ++ ) {
	const measure = tick > WARMUP_TICKS;
	const snapshotStarted = performance.now();
	const baseS = tick * 0.13;
	const vehicles = systems.map( ( system, index ) => vehicleAt(
		system.botId,
		baseS + index * 6.4,
		( index - 2 ) * 0.42,
		5.5 + index * 0.2,
	) );
	vehicles.unshift( vehicleAt( 0, baseS + track.length * 0.55, 0, 4.5 ) );
	const world = {
		tick,
		vehicles,
		staticObstacles: [],
		raceState: { active: true },
	};
	if ( measure ) snapshotBuildMs += performance.now() - snapshotStarted;

	const decisionsStarted = performance.now();
	for ( const system of systems ) {
		const self = vehicles.find( ( vehicle ) => vehicle.id === system.botId );
		const point = track.sampleAtS( self.trackS, self.lateralError );
		const progress = {
			cursor: point.index,
			s: point.s,
			progress: point.s / track.length,
			lap: 0,
			lastDeltaS: 0.13,
			lateralError: self.lateralError,
			headingDot: 1,
			wrongWayTicks: 0,
			projection: { point },
		};
		const input = system.update( {
			tick,
			fixedDeltaSeconds: FIXED_DELTA_SECONDS,
			world,
			progress,
			raceActive: true,
		} );
		if ( ! Number.isFinite( input.throttle + input.brake + input.steer ) ) {
			throw new Error( `Non-finite bot input at tick ${ tick }.` );
		}
		decisionCount ++;
	}
	if ( measure ) botDecisionMs += performance.now() - decisionsStarted;
}

const averageDecisionTickMs = botDecisionMs / MEASURED_TICKS;
const report = {
	version: 1,
	fixture: BOT_TRACK_FIXTURES.enduranceLoop.id,
	trackHash: track.hash,
	trackPoints: track.points.length,
	botCount: BOT_COUNT,
	warmupTicks: WARMUP_TICKS,
	measuredTicks: MEASURED_TICKS,
	measurementsMs: {
		trackNavigationBuilder: trackBuildMs,
		worldSnapshotBuilderTotal: snapshotBuildMs,
		worldSnapshotBuilderPerTick: snapshotBuildMs / MEASURED_TICKS,
		allBotDecisionsTotal: botDecisionMs,
		allBotDecisionsPerTick: averageDecisionTickMs,
		perBotDecision: botDecisionMs / ( MEASURED_TICKS * BOT_COUNT ),
	},
	decisionCount,
	budget: {
		maxAverageDecisionMs: MAX_AVERAGE_DECISION_MS,
		pass: averageDecisionTickMs <= MAX_AVERAGE_DECISION_MS,
	},
	notes: [
		'performance.now() is used by this external benchmark only, never by AI decisions.',
		'Browser E2E covers crashcat physics and rendering separately.',
	],
};

await mkdir( 'test-results', { recursive: true } );
await writeFile( 'test-results/bot-benchmark.json', `${ JSON.stringify( report, null, 2 ) }\n` );
console.log( JSON.stringify( report, null, 2 ) );
if ( ! report.budget.pass ) process.exitCode = 1;
