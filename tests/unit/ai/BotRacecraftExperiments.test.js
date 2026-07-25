import { describe, expect, it } from 'vitest';
import { TRACK_CELLS } from '../../../js/Track.js';
import {
	deriveTrafficStyleIndex,
	deriveTrafficStyleHash,
} from '../../../js/ai/config/BotConfig.js';
import { BOT_ID_BASE, VEHICLE_COLLISION_RADIUS } from '../../../js/ai/config/BotConstants.js';
import { resolveBotProfile } from '../../../js/ai/config/BotExperiments.js';
import { getBotDifficultyProfile } from '../../../js/ai/config/BotDifficultyProfiles.js';
import { CONTACT_CANDIDATE_CLASSES } from '../../../js/ai/config/BotConstants.js';
import { BotRecoveryController } from '../../../js/ai/recovery/BotRecoveryController.js';
import { StuckDetector } from '../../../js/ai/recovery/StuckDetector.js';
import {
	classifyPassCandidate,
	contactGeometryOffsets,
	physicalSeparation,
} from '../../../js/ai/tactics/ContactPolicy.js';
import { TacticalController } from '../../../js/ai/tactics/TacticalController.js';
import { buildTrackNavigation } from '../../../js/ai/track/TrackNavigationBuilder.js';

const track = buildTrackNavigation( {
	id: 'racecraft-experiments-v4',
	cells: TRACK_CELLS,
	checkpoints: [],
}, { useCache: false } );

function vehicle( id, s, offset = 0, speed = 8, extras = {} ) {
	const point = track.sampleAtS( s, offset );
	return {
		id,
		position: point.position,
		velocity: {
			x: point.tangent.x * speed,
			y: 0,
			z: point.tangent.z * speed,
		},
		forward: point.tangent,
		speed,
		trackS: point.s,
		lateralError: offset,
		headingDot: 1,
		width: 1.15,
		length: 2.2,
		collisionRadius: VEHICLE_COLLISION_RADIUS,
		isBot: true,
		isActive: true,
		contacts: 0,
		recoveryState: 'NORMAL',
		...extras,
	};
}

function update( controller, self, opponents, profile, desiredSpeed = 14 ) {
	return controller.update( {
		track,
		self,
		vehicles: [ self, ...opponents ],
		profile,
		desiredSpeed,
	} );
}

describe( 'bots.4 experiment presets', () => {
	it( 'keeps control detection and maneuver defaults', () => {
		const control = resolveBotProfile( 'hard', 'control', { testMode: true } );
		expect( control.recoveryWrongWayTicks ).toBe( 75 );
		expect( control.recoveryLocalWrongWay ).toBe( false );
		expect( control.allowControlledContact ).toBe( false );
		expect( control.contactGeometryCandidates ).toBe( false );
	} );

	it( 'isolates recovery-maneuver from detector changes', () => {
		const profile = resolveBotProfile( 'medium', 'recovery-maneuver', { testMode: true } );
		expect( profile.recoveryEarlyExit ).toBe( true );
		expect( profile.recoveryForceReturnThrottle ).toBe( true );
		expect( profile.recoveryLocalWrongWay ).toBe( false );
		expect( profile.recoveryWrongWayTicks ).toBe( getBotDifficultyProfile( 'medium' ).recoveryWrongWayTicks );
	} );

	it( 'isolates recovery-detector from maneuver changes', () => {
		const profile = resolveBotProfile( 'expert', 'recovery-detector', { testMode: true } );
		expect( profile.recoveryLocalWrongWay ).toBe( true );
		expect( profile.recoveryWrongWayTicks ).toBe( 12 );
		expect( profile.recoveryEarlyExit ).toBe( false );
	} );

	it( 'treats combined-final as a deprecated alias', () => {
		const profile = resolveBotProfile( 'hard', 'combined-final', { testMode: true } );
		expect( profile.contactGeometryCandidates ).toBe( true );
		expect( profile.experimentId ).toBe( 'combined-final' );
	} );
} );

describe( 'physics-aligned contact geometry', () => {
	const geometry = resolveBotProfile( 'hard', 'contact-geometry-only', { testMode: true } );

	it( 'builds touch offsets from 0.5 m collision radii', () => {
		const self = vehicle( 1001, 30, 0, 9 );
		const target = vehicle( 1002, 36, 0.2, 7 );
		const [ left, right ] = contactGeometryOffsets( {
			self,
			target,
			desiredTouchDepth: geometry.desiredTouchDepth,
			usableLeft: 2.4,
			usableRight: 2.4,
		} );
		const sepLeft = physicalSeparation(
			Math.abs( left - target.lateralError ),
			VEHICLE_COLLISION_RADIUS,
			VEHICLE_COLLISION_RADIUS,
		);
		const sepRight = physicalSeparation(
			Math.abs( right - target.lateralError ),
			VEHICLE_COLLISION_RADIUS,
			VEHICLE_COLLISION_RADIUS,
		);
		expect( sepLeft ).toBeCloseTo( - geometry.desiredTouchDepth, 5 );
		expect( sepRight ).toBeCloseTo( - geometry.desiredTouchDepth, 5 );
	} );

	it( 'classifies a radius-matched candidate as CONTROLLED_CONTACT', () => {
		const self = vehicle( 1001, 30, 0, 9 );
		const target = vehicle( 1002, 36, 0.15, 7.5 );
		const depth = geometry.desiredTouchDepth;
		const offset = target.lateralError
			+ ( VEHICLE_COLLISION_RADIUS + VEHICLE_COLLISION_RADIUS - depth );
		const candidate = {
			offset,
			edgeClearance: 1.2,
			corridorBlocked: true,
			collisionRisk: 0.55,
		};
		expect( physicalSeparation(
			Math.abs( offset - target.lateralError ),
			VEHICLE_COLLISION_RADIUS,
			VEHICLE_COLLISION_RADIUS,
		) ).toBeCloseTo( - depth, 8 );
		expect( classifyPassCandidate( {
			candidate,
			self,
			target,
			profile: geometry,
			trackHalfWidth: 2.5,
			attackTargetId: target.id,
			defendingOverlap: false,
			contactBudgetRemaining: 18,
			pairOnCooldown: false,
		} ) ).toBe( CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT );
	} );

	it( 'starts a controlled-contact attack without SAFE fallback', () => {
		const controller = new TacticalController( { tieBreaker: 2, styleIndex: 2 } );
		const self = vehicle( 1001, 30, 0, 9 );
		const leader = vehicle( 1002, 34.8, 0.05, 7.4 );
		const leftBlocker = vehicle( 1003, 34.5, - 1.9, 7 );
		const rightBlocker = vehicle( 1004, 34.5, 1.9, 7 );
		const result = update( controller, self, [ leader, leftBlocker, rightBlocker ], geometry );
		expect( result.state ).toBe( 'PREPARE_OVERTAKE' );
		expect( result.candidateClass ).toBe( CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT );
		expect( result.contactIntent ).toBe( true );
	} );

	it( 'does not spend contact budget before physical touch', () => {
		const controller = new TacticalController( { tieBreaker: 2, styleIndex: 2 } );
		const self = vehicle( 1001, 30, 0, 9 );
		const leader = vehicle( 1002, 38, 0.1, 7.2 );
		update( controller, self, [ leader ], geometry );
		const before = controller.contactBudgetRemaining;
		const far = vehicle( 1001, 31, 0.8, 9 );
		update( controller, far, [ leader ], geometry );
		expect( controller.contactBudgetRemaining ).toBe( before );
	} );

	it( 'forbids recovery targets and excessive closing speed', () => {
		const self = vehicle( 1001, 30, 0, 12 );
		const recovering = vehicle( 1002, 36, 0.1, 4, { recoveryState: 'REVERSE' } );
		const [ , right ] = contactGeometryOffsets( {
			self,
			target: recovering,
			desiredTouchDepth: geometry.desiredTouchDepth,
			usableLeft: 2.4,
			usableRight: 2.4,
		} );
		expect( classifyPassCandidate( {
			candidate: {
				offset: right,
				edgeClearance: 1.2,
				corridorBlocked: true,
				collisionRisk: 0.4,
			},
			self,
			target: recovering,
			profile: geometry,
			trackHalfWidth: 2.5,
			attackTargetId: recovering.id,
			defendingOverlap: false,
			contactBudgetRemaining: 18,
			pairOnCooldown: false,
		} ) ).toBe( CONTACT_CANDIDATE_CLASSES.FORBIDDEN );
	} );
} );

describe( 'traffic style permutation', () => {
	it( 'assigns each of five bots a unique style slot for one seed', () => {
		const seed = 12345;
		const styles = [ 0, 1, 2, 3, 4 ].map( ( grid ) => (
			deriveTrafficStyleIndex( seed, BOT_ID_BASE + grid, grid )
		) );
		expect( [ ...styles ].sort( ( a, b ) => a - b ) ).toEqual( [ 0, 1, 2, 3, 4 ] );
		expect( deriveTrafficStyleIndex( seed, BOT_ID_BASE, 0 ) ).toBe( styles[ 0 ] );
	} );

	it( 'rotates the permutation when the seed changes', () => {
		const a = deriveTrafficStyleIndex( 7, BOT_ID_BASE, 0 );
		const b = deriveTrafficStyleIndex( 100, BOT_ID_BASE, 0 );
		expect( deriveTrafficStyleHash( 7, 0 ) ).not.toBe( deriveTrafficStyleHash( 100, 0 ) );
		expect( a ).not.toBe( b );
	} );
} );

describe( 'recovery detector hysteresis', () => {
	it( 'ignores stale wrongWayTicks once heading is recovered', () => {
		const detector = new StuckDetector();
		expect( detector.update( {
			speed: 3,
			throttle: 1,
			progressDelta: 0.05,
			lateralError: 0,
			trackWidth: 3.2,
			wrongWayTicks: 200,
			headingDot: 0.9,
			yawRate: 0,
			contacts: 0,
			raceActive: true,
			patienceTicks: 90,
			wrongWayTriggerTicks: 75,
			localWrongWay: false,
		} ) ).toBeNull();
		expect( detector.update( {
			speed: 3,
			throttle: 1,
			progressDelta: 0,
			lateralError: 0,
			trackWidth: 3.2,
			wrongWayTicks: 200,
			headingDot: - 0.5,
			yawRate: 0,
			contacts: 0,
			raceActive: true,
			patienceTicks: 90,
			wrongWayTriggerTicks: 75,
			localWrongWay: false,
		} ) ).toBe( 'WRONG_WAY' );
	} );

	it( 'uses a local wrong-way counter and does not re-arm until cleared', () => {
		const profile = resolveBotProfile( 'medium', 'recovery-detector', { testMode: true } );
		const detector = new StuckDetector();
		let reason = null;
		for ( let tick = 0; tick < 30; tick ++ ) {
			reason = detector.update( {
				speed: 1.2,
				throttle: 1,
				progressDelta: 0,
				lateralError: 0,
				trackWidth: 3.2,
				wrongWayTicks: 200,
				headingDot: - 0.9,
				yawRate: 0,
				contacts: 0,
				raceActive: true,
				patienceTicks: profile.recoveryPatienceTicks,
				wrongWayTriggerTicks: profile.recoveryWrongWayTicks,
				localWrongWay: true,
				wrongWayArmHeading: profile.recoveryWrongWayArmHeading,
				wrongWayProgressMax: profile.recoveryWrongWayProgressMax,
				wrongWayClearTicks: profile.recoveryWrongWayClearTicks,
				detectorCooldownTicks: profile.recoveryDetectorCooldownTicks,
			} );
			if ( reason ) break;
		}
		expect( reason ).toBe( 'WRONG_WAY' );
		expect( detector.armed ).toBe( false );
		for ( let tick = 0; tick < 20; tick ++ ) {
			expect( detector.update( {
				speed: 1.2,
				throttle: 1,
				progressDelta: 0,
				lateralError: 0,
				trackWidth: 3.2,
				wrongWayTicks: 200,
				headingDot: - 0.9,
				yawRate: 0,
				contacts: 0,
				raceActive: true,
				patienceTicks: profile.recoveryPatienceTicks,
				wrongWayTriggerTicks: profile.recoveryWrongWayTicks,
				localWrongWay: true,
				detectorCooldownTicks: 0,
			} ) ).toBeNull();
		}
	} );

	it( 'forces return throttle instead of clamping normal input', () => {
		const profile = resolveBotProfile( 'hard', 'recovery-maneuver', { testMode: true } );
		const recovery = new BotRecoveryController( { botId: 1001 } );
		recovery.reason = 'NO_PROGRESS';
		recovery.state = 'RETURN_TO_PATH';
		recovery.stateTicks = 0;
		const result = recovery.update( {
			normalInput: { throttle: 0.1, brake: 0.4, steer: 0, handbrake: false, resetRequest: false },
			normalSteer: 0,
			speed: 2,
			progressDelta: 0.05,
			lateralError: 0.2,
			trackWidth: 3.2,
			headingDot: 0.7,
			headingError: 0.1,
			yawRate: 0,
			wrongWayTicks: 0,
			contacts: 0,
			profile,
			raceActive: true,
			trackS: 12,
			worldPosition: { x: 0, z: 0 },
		} );
		expect( result.input.throttle ).toBeGreaterThanOrEqual( 0.55 );
		expect( result.input.brake ).toBe( 0 );
		expect( result.input.resetRequest ).toBe( false );
	} );
} );

describe( 'pass confirmation contract', () => {
	it( 'still requires three metres for fifteen ticks', () => {
		const controller = new TacticalController( { tieBreaker: 4 } );
		const profile = resolveBotProfile( 'hard', 'flow-timeout-only', { testMode: true } );
		let self = vehicle( 1001, 30, 0, 10 );
		let target = vehicle( 1002, 36, - 1, 5 );
		update( controller, self, [ target ], profile );
		for ( let tick = 0; tick < 14; tick ++ ) {
			self = vehicle( 1001, 44 + tick * 0.1, 1.7, 10 );
			target = vehicle( 1002, 40 + tick * 0.1, - 0.2, 5 );
			expect( update( controller, self, [ target ], profile ).completedPassTargetId ).toBeNull();
		}
		expect( update(
			controller,
			vehicle( 1001, 46, 1.7, 10 ),
			[ vehicle( 1002, 42, - 0.2, 5 ) ],
			profile,
		).completedPassTargetId ).toBe( 1002 );
	} );
} );
