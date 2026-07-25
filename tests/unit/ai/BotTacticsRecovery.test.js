import { describe, expect, it } from 'vitest';
import { TRACK_CELLS } from '../../../js/Track.js';
import { buildTrackNavigation } from '../../../js/ai/track/TrackNavigationBuilder.js';
import { getBotDifficultyProfile } from '../../../js/ai/config/BotDifficultyProfiles.js';
import { LocalTrajectoryPlanner } from '../../../js/ai/tactics/LocalTrajectoryPlanner.js';
import { scoreTrajectory } from '../../../js/ai/tactics/TrajectoryScorer.js';
import { BotRecoveryController } from '../../../js/ai/recovery/BotRecoveryController.js';
import { BotStateHasher } from '../../../js/ai/debug/BotStateHasher.js';
import { BotReplayRecorder } from '../../../js/ai/debug/BotReplayRecorder.js';
import { BotReplayPlayer } from '../../../js/ai/debug/BotReplayPlayer.js';

const track = buildTrackNavigation( {
	id: 'default',
	cells: TRACK_CELLS,
	checkpoints: [],
}, { useCache: false } );
const profile = getBotDifficultyProfile( 'medium' );

function snapshotVehicle( id, s, offset = 0, speed = 6 ) {
	const point = track.sampleAtS( s, offset );
	return {
		id,
		position: point.position,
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

describe( 'trajectory planning', () => {
	it( 'penalizes collision risk before racing-line preference', () => {
		const safe = scoreTrajectory( {
			offset: 1,
			previousOffset: 0,
			collisionRisk: 0,
			edgeClearance: 1,
			curvature: 0,
		} );
		const blocked = scoreTrajectory( {
			offset: 0,
			previousOffset: 0,
			collisionRisk: 1,
			edgeClearance: 2,
			curvature: 0,
		} );
		expect( safe ).toBeGreaterThan( blocked );
	} );

	it( 'selects the same candidate for the same snapshot and tie breaker', () => {
		const planner = new LocalTrajectoryPlanner();
		const context = {
			track,
			self: snapshotVehicle( 1001, 5, 0, 8 ),
			opponents: [ snapshotVehicle( 1002, 9, 0, 3 ) ],
			profile,
			previousOffset: 0,
			tieBreaker: 123,
		};
		expect( planner.plan( context ).selected ).toEqual( planner.plan( context ).selected );
	} );
} );

describe( 'BotRecoveryController', () => {
	it( 'does not trigger while the race is inactive', () => {
		const recovery = new BotRecoveryController( { botId: 1001 } );
		for ( let tick = 0; tick < 500; tick ++ ) {
			const result = recovery.update( {
				normalInput: { throttle: 1, brake: 0, steer: 0, handbrake: false, resetRequest: false },
				normalSteer: 0,
				speed: 0,
				progressDelta: 0,
				lateralError: 0,
				trackWidth: 3.2,
				headingDot: 1,
				wrongWayTicks: 0,
				contacts: 0,
				profile,
				raceActive: false,
			} );
			expect( result.state ).toBe( 'NORMAL' );
		}
	} );

	it( 'keeps alternating physical recovery attempts without a mid-track reset', () => {
		const recovery = new BotRecoveryController( { botId: 1001 } );
		const states = new Set();
		let requested = false;
		for ( let tick = 0; tick < 900; tick ++ ) {
			const result = recovery.update( {
				normalInput: { throttle: 1, brake: 0, steer: 0.4, handbrake: false, resetRequest: false },
				normalSteer: 0.4,
				speed: 0,
				progressDelta: 0,
				lateralError: 5,
				trackWidth: 3.2,
				headingDot: - 1,
				wrongWayTicks: 100,
				contacts: 5,
				profile,
				raceActive: true,
			} );
			states.add( result.state );
			if ( result.input.resetRequest ) {
				requested = true;
				break;
			}
		}
		expect( states.has( 'REVERSE' ) ).toBe( true );
		expect( states.has( 'REALIGN' ) ).toBe( true );
		expect( requested ).toBe( false );
		expect( recovery.attempts ).toBeGreaterThan( 1 );
	} );
} );

describe( 'bot replay and state hash', () => {
	const record = {
		state: {
			botId: 1001,
			progress: 0.2,
			pathCursor: 4,
			tacticalState: 'RACE',
			recoveryState: 'NORMAL',
		},
		vehicle: snapshotVehicle( 1001, 5 ),
		input: { throttle: 0.5, brake: 0, steer: 0.1 },
	};

	it( 'produces the same explicit-field hash', () => {
		const first = new BotStateHasher();
		const second = new BotStateHasher();
		expect( first.update( 60, [ record ] ) ).toBe( second.update( 60, [ record ] ) );
	} );

	it( 'rejects replay data for another track hash', () => {
		const recorder = new BotReplayRecorder( {
			trackHash: track.hash,
			seed: 1,
			fixedDeltaSeconds: 1 / 60,
			config: {},
		} );
		const replay = recorder.export();
		expect( () => BotReplayRecorder.validateForTrack( replay, 'other' ) ).toThrow( /track hash/i );
	} );

	it( 'supports input playback and decision comparison', () => {
		const recorder = new BotReplayRecorder( {
			trackHash: track.hash,
			seed: 1,
			fixedDeltaSeconds: 1 / 60,
			config: { opponents: 1 },
			vehicles: [ {
				id: 1001,
				isBot: true,
				modelId: 'vehicle-truck-green',
				spawn: { position: [ 0, 0.5, 0 ], angle: 0 },
			} ],
		} );
		const decision = {
			botId: 1001,
			input: {
				throttle: 0.5,
				brake: 0,
				steer: 0.1,
				handbrake: false,
				resetRequest: false,
			},
			tacticalState: 'RACE',
			recoveryState: 'NORMAL',
		};
		recorder.record( 30, {
			playerInput: { throttle: 0, steer: 0 },
			decisions: [ decision ],
		} );
		const replay = recorder.export();
		const inputPlayer = new BotReplayPlayer( {
			replay,
			trackHash: track.hash,
			mode: 'input',
		} );
		expect( inputPlayer.getInputFrame( 30 )?.botInputs[ 0 ] ).toEqual( {
			botId: 1001,
			input: decision.input,
		} );
		const decisionPlayer = new BotReplayPlayer( {
			replay,
			trackHash: track.hash,
			mode: 'decision',
		} );
		expect( decisionPlayer.compareDecisionFrame( 30, [ decision ] ) ).toEqual( {
			ok: true,
			tick: 30,
			mismatches: [],
		} );
		expect( decisionPlayer.compareDecisionFrame( 30, [ {
			...decision,
			input: { ...decision.input, steer: - 0.1 },
		} ] ).ok ).toBe( false );
	} );
} );
