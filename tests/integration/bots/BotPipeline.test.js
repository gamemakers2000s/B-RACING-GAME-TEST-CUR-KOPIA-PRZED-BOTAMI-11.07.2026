import { describe, expect, it } from 'vitest';
import { BotSystem } from '../../../js/ai/BotSystem.js';
import { TrackProgressTracker } from '../../../js/ai/progress/TrackProgressTracker.js';
import { buildTrackNavigation } from '../../../js/ai/track/TrackNavigationBuilder.js';
import { BotReplayPlayer } from '../../../js/ai/debug/BotReplayPlayer.js';
import { BotReplayRecorder } from '../../../js/ai/debug/BotReplayRecorder.js';
import { EDITOR_BOT_TRACK } from '../../fixtures/botTracks.js';

const FIXED_DELTA_SECONDS = 1 / 60;

function snapshotVehicle( track, id, s, speed, lap = 0 ) {
	const sample = track.sampleAtS( s );
	return {
		id,
		position: { ...sample.position, y: 0.5 },
		rotation: { x: 0, y: 0, z: 0, w: 1 },
		velocity: {
			x: sample.tangent.x * speed,
			y: 0,
			z: sample.tangent.z * speed,
		},
		angularVelocity: { x: 0, y: 0, z: 0 },
		forward: sample.tangent,
		speed,
		trackS: sample.s,
		trackProgress: sample.s / track.length,
		lateralError: 0,
		headingDot: 1,
		pathCursor: sample.index,
		lap,
		width: 1.15,
		length: 2.2,
		isBot: id !== 0,
		isActive: true,
		contacts: 0,
	};
}

function runDeterministicPipeline() {
	const track = buildTrackNavigation( EDITOR_BOT_TRACK, { useCache: false } );
	const tracker = new TrackProgressTracker( track );
	const bot = new BotSystem( {
		botId: 1001,
		seed: 100,
		difficulty: 'medium',
		track,
	} );
	const recorder = new BotReplayRecorder( {
		trackHash: track.hash,
		seed: 100,
		fixedDeltaSeconds: FIXED_DELTA_SECONDS,
		config: { opponents: 1, difficulty: 'medium' },
	} );
	const outputs = [];
	const stepCount = Math.ceil( track.length / track.spacing ) * 2 + 8;
	for ( let tick = 1; tick <= stepCount; tick ++ ) {
		const distance = tick * track.spacing;
		const current = snapshotVehicle( track, 1001, distance, 5, tracker.lap );
		const progress = tracker.update( current.position, current.forward );
		current.trackS = progress.s;
		current.trackProgress = progress.progress;
		current.pathCursor = progress.cursor;
		current.lap = progress.lap;
		const world = {
			tick,
			vehicles: [
				current,
				snapshotVehicle( track, 0, distance + track.length * 0.5, 0 ),
			],
			staticObstacles: [],
			raceState: { active: true },
		};
		const input = bot.update( {
			tick,
			fixedDeltaSeconds: FIXED_DELTA_SECONDS,
			world,
			progress,
			raceActive: true,
		} );
		const state = bot.getState();
		const decision = {
			botId: 1001,
			input,
			tacticalState: state.tacticalState,
			recoveryState: state.recoveryState,
		};
		recorder.record( tick, { playerInput: null, decisions: [ decision ] } );
		outputs.push( decision );
	}
	return { track, tracker, outputs, replay: recorder.export() };
}

describe( 'bot pipeline integration', () => {
	it( 'drives an editor-format track through navigation, progress, and control', () => {
		const run = runDeterministicPipeline();
		expect( run.tracker.lap ).toBeGreaterThanOrEqual( 1 );
		expect( run.outputs.every( ( decision ) => (
			Number.isFinite( decision.input.throttle )
				&& Number.isFinite( decision.input.brake )
				&& Number.isFinite( decision.input.steer )
				&& decision.input.resetRequest === false
		) ) ).toBe( true );
	} );

	it( 'regenerates the same decisions for the same track and seed', () => {
		const first = runDeterministicPipeline();
		const second = runDeterministicPipeline();
		expect( second.outputs ).toEqual( first.outputs );
		const comparison = new BotReplayPlayer( {
			replay: first.replay,
			trackHash: first.track.hash,
			mode: 'decision',
		} );
		for ( let index = 0; index < second.outputs.length; index ++ ) {
			expect( comparison.compareDecisionFrame( index + 1, [ second.outputs[ index ] ] ).ok ).toBe( true );
		}
	} );
} );
