import { describe, expect, it } from 'vitest';
import { TRACK_CELLS } from '../../../js/Track.js';
import { BOT_ID_BASE, VEHICLE_COLLISION_RADIUS } from '../../../js/ai/config/BotConstants.js';
import { resolveBotProfile } from '../../../js/ai/config/BotExperiments.js';
import { StuckDetector } from '../../../js/ai/recovery/StuckDetector.js';
import { BotRecoveryController } from '../../../js/ai/recovery/BotRecoveryController.js';
import { ObstacleBypassCoordinator } from '../../../js/ai/tactics/ObstacleBypassCoordinator.js';
import {
	bypassParams,
	bypassTargetOffset,
	computeBypassSpeedPlan,
	detectTrafficBlock,
	evaluateBypassSides,
	laneLeaderMinGap,
	updateStationaryTicks,
} from '../../../js/ai/tactics/TrafficBlockContext.js';
import { classifyPassCandidate } from '../../../js/ai/tactics/ContactPolicy.js';
import { buildTrackNavigation } from '../../../js/ai/track/TrackNavigationBuilder.js';

const track = buildTrackNavigation( {
	id: 'stationary-bypass-v1',
	cells: TRACK_CELLS,
	checkpoints: [],
}, { useCache: false } );

function vehicle( id, s, offset = 0, speed = 0, extras = {} ) {
	const point = track.sampleAtS( s, offset );
	return {
		id,
		position: point.position,
		velocity: { x: point.tangent.x * speed, y: 0, z: point.tangent.z * speed },
		forward: point.tangent,
		speed,
		trackS: point.s,
		lateralError: offset,
		headingDot: extras.headingDot ?? 1,
		width: 1.15,
		length: 2.2,
		collisionRadius: VEHICLE_COLLISION_RADIUS,
		isBot: id >= BOT_ID_BASE,
		isActive: true,
		contacts: 0,
		recoveryState: 'NORMAL',
		...extras,
	};
}

describe( 'stationary traffic block detection', () => {
	it( 'detects a stationary vehicle on center / left / right', () => {
		const ticks = new Map();
		const profile = resolveBotProfile( 'medium', 'control', { testMode: true } );
		for ( const offset of [ 0, - 1.1, 1.1 ] ) {
			ticks.clear();
			const obstacle = vehicle( 0, 20, offset, 0 );
			const self = vehicle( 1001, 12, 0, 6 );
			for ( let i = 0; i < profile.bypassStationaryConfirmTicks; i ++ ) {
				updateStationaryTicks( ticks, [ self, obstacle ] );
			}
			const block = detectTrafficBlock( {
				self,
				vehicles: [ self, obstacle ],
				trackLength: track.length,
				trackWidth: 3.2,
				stationaryTicksById: ticks,
				profile,
			} );
			expect( block?.obstacle.id ).toBe( 0 );
			expect( block?.reason ).toBe( 'STATIONARY_AHEAD' );
		}
	} );

	it( 'expert confirms after four stationary ticks at low approach speed', () => {
		const ticks = new Map();
		const profile = resolveBotProfile( 'expert', 'control', { testMode: true } );
		const obstacle = vehicle( 0, 18, 0, 0 );
		const self = vehicle( 1001, 10, 0, 3 );
		for ( let i = 0; i < 3; i ++ ) updateStationaryTicks( ticks, [ self, obstacle ] );
		expect( detectTrafficBlock( {
			self,
			vehicles: [ self, obstacle ],
			trackLength: track.length,
			trackWidth: 3.2,
			stationaryTicksById: ticks,
			profile,
		} ) ).toBeNull();
		updateStationaryTicks( ticks, [ self, obstacle ] );
		expect( detectTrafficBlock( {
			self,
			vehicles: [ self, obstacle ],
			trackLength: track.length,
			trackWidth: 3.2,
			stationaryTicksById: ticks,
			profile,
		} )?.obstacle.id ).toBe( 0 );
	} );

	it( 'keeps the bot side when already committed laterally', () => {
		const coordinator = new ObstacleBypassCoordinator();
		const profile = resolveBotProfile( 'expert', 'control', { testMode: true } );
		const obstacle = vehicle( 0, 18, 0, 0 );
		const self = vehicle( 1001, 10, 0.5, 5 );
		for ( let i = 0; i < 12; i ++ ) {
			updateStationaryTicks( coordinator.stationaryTicksById, [ self, obstacle ] );
		}
		const assignment = coordinator.assign( {
			vehicles: [ self, obstacle ],
			track,
			botIds: [ 1001 ],
			profileByBotId: new Map( [ [ 1001, profile ] ] ),
		} ).get( 1001 );
		expect( assignment.side ).toBe( 1 );
	} );

	it( 'splits five bots deterministically across two corridors', () => {
		const coordinator = new ObstacleBypassCoordinator();
		const profile = resolveBotProfile( 'expert', 'control', { testMode: true } );
		const obstacle = vehicle( 0, 14, 0, 0 );
		const bots = [ 0, 1, 2, 3, 4 ].map( ( index ) => (
			vehicle( BOT_ID_BASE + index, 6 + index * 0.35, 0, 5 )
		) );
		for ( let i = 0; i < 12; i ++ ) {
			updateStationaryTicks( coordinator.stationaryTicksById, [ obstacle, ...bots ] );
		}
		const profileByBotId = new Map( bots.map( ( bot ) => [ bot.id, profile ] ) );
		const first = coordinator.assign( {
			vehicles: [ obstacle, ...bots ],
			track,
			botIds: bots.map( ( bot ) => bot.id ),
			profileByBotId,
		} );
		const second = coordinator.assign( {
			vehicles: [ obstacle, ...bots ],
			track,
			botIds: bots.map( ( bot ) => bot.id ),
			profileByBotId,
		} );
		expect( first.size ).toBe( 5 );
		const sides = bots.map( ( bot ) => first.get( bot.id ).side );
		expect( new Set( sides ).size ).toBeGreaterThan( 1 );
		expect( bots.map( ( bot ) => second.get( bot.id ).side ) ).toEqual( sides );
		expect( bots.map( ( bot ) => second.get( bot.id ).queueRank ) )
			.toEqual( bots.map( ( bot ) => first.get( bot.id ).queueRank ) );
		expect( bots.map( ( bot ) => second.get( bot.id ).corridorClass ) )
			.toEqual( bots.map( ( bot ) => first.get( bot.id ).corridorClass ) );
	} );

	it( 'runs parallel bypass streams and tracks laneLeaderId', () => {
		const coordinator = new ObstacleBypassCoordinator();
		const profile = resolveBotProfile( 'expert', 'control', { testMode: true } );
		const obstacle = vehicle( 0, 18, 0, 0 );
		const lead = vehicle( 1001, 12, - 0.6, 8 );
		const trail = vehicle( 1002, 8, - 0.6, 8 );
		for ( let i = 0; i < 8; i ++ ) {
			updateStationaryTicks( coordinator.stationaryTicksById, [ obstacle, lead, trail ] );
		}
		const assignment = coordinator.assign( {
			vehicles: [ obstacle, lead, trail ],
			track,
			botIds: [ 1001, 1002 ],
			profileByBotId: new Map( [
				[ 1001, profile ],
				[ 1002, profile ],
			] ),
		} );
		expect( assignment.get( 1001 ).side ).toBe( - 1 );
		expect( assignment.get( 1002 ).side ).toBe( - 1 );
		expect( assignment.get( 1001 ).mode ).toBe( 'bypass' );
		expect( assignment.get( 1002 ).mode ).toBe( 'bypass' );
		expect( assignment.get( 1002 ).laneLeaderId ).toBe( 1001 );
		expect( assignment.get( 1001 ).laneLeaderId ).toBeNull();
	} );

	it( 'queues trailing bots only when the lane leader is too close', () => {
		const coordinator = new ObstacleBypassCoordinator();
		const profile = resolveBotProfile( 'medium', 'control', { testMode: true } );
		const obstacle = vehicle( 0, 14, 0, 0 );
		const lead = vehicle( 1001, 10, - 0.5, 5 );
		const trail = vehicle( 1002, 8, - 0.5, 5 );
		for ( let i = 0; i < 12; i ++ ) {
			updateStationaryTicks( coordinator.stationaryTicksById, [ obstacle, lead, trail ] );
		}
		const assignment = coordinator.assign( {
			vehicles: [ obstacle, lead, trail ],
			track,
			botIds: [ 1001, 1002 ],
			profileByBotId: new Map( [
				[ 1001, profile ],
				[ 1002, profile ],
			] ),
		} );
		expect( assignment.get( 1002 ).laneLeaderId ).toBe( 1001 );
		expect( assignment.get( 1002 ).mode ).toBe( 'queue' );
		expect( laneLeaderMinGap( trail, lead ) ).toBeGreaterThan( 2 );
	} );
} );

describe( 'predictive bypass speed plan', () => {
	it( 'does not hard-cap at 3.6 m/s when the corridor is reachable', () => {
		const profile = resolveBotProfile( 'expert', 'control', { testMode: true } );
		const self = vehicle( 1001, 8, 0, 10 );
		const obstacle = vehicle( 0, 14, 0, 0 );
		const targetOffset = bypassTargetOffset( self, obstacle, 1, 2.5, 2.5, profile );
		const plan = computeBypassSpeedPlan( {
			self,
			obstacle,
			targetOffset,
			gap: 6,
			profile,
		} );
		expect( plan.bypassSpeedLimit ).toBeGreaterThan( 3.6 );
		expect( plan.bypassSpeedLimit === Number.POSITIVE_INFINITY || plan.bypassSpeedLimit > 3.6 ).toBe( true );
	} );

	it( 'keeps a continuous limit around the timeToClear = timeToImpact boundary', () => {
		// Official Medium is the former Hard profile used by this boundary case.
		const profile = resolveBotProfile( 'medium', 'control', { testMode: true } );
		const obstacle = vehicle( 0, 20, 0, 0 );
		const targetOffset = 1.2;
		const samples = [];
		for ( const gap of [ 5.4, 5.6, 5.8, 6.0, 6.2 ] ) {
			const self = vehicle( 1001, 20 - gap, 0.2, 9 );
			samples.push( computeBypassSpeedPlan( {
				self,
				obstacle,
				targetOffset,
				gap,
				profile,
			} ).bypassSpeedLimit );
		}
		for ( let i = 1; i < samples.length; i ++ ) {
			const delta = Math.abs( samples[ i ] - samples[ i - 1 ] );
			expect( delta ).toBeLessThan( 2.5 );
		}
	} );

	it( 'holds free pace once release clearance is met', () => {
		const profile = resolveBotProfile( 'expert', 'control', { testMode: true } );
		const params = bypassParams( profile );
		const self = vehicle( 1001, 10, 1.35, 12 );
		const obstacle = vehicle( 0, 14, 0, 0 );
		const plan = computeBypassSpeedPlan( {
			self,
			obstacle,
			targetOffset: 1.35,
			gap: 4,
			profile,
		} );
		expect( self.lateralError ).toBeGreaterThanOrEqual(
			VEHICLE_COLLISION_RADIUS * 2 + params.releaseClearance - 0.01,
		);
		expect( plan.canHoldPace ).toBe( true );
		expect( plan.bypassSpeedLimit ).toBe( Number.POSITIVE_INFINITY );
		expect( plan.brakeReason ).toBeNull();
	} );

	it( 'keeps rolling while finishing lateral clearance alongside', () => {
		const profile = resolveBotProfile( 'expert', 'control', { testMode: true } );
		const self = vehicle( 1001, 14, 0.85, 6 );
		const obstacle = vehicle( 0, 14, 0, 0 );
		const plan = computeBypassSpeedPlan( {
			self,
			obstacle,
			targetOffset: 1.24,
			gap: 0.2,
			profile,
		} );
		expect( plan.bypassSpeedLimit ).toBeGreaterThanOrEqual( 2.2 );
		expect( plan.brakeReason ).not.toBe( 'OVERLAP_PENDING' );
	} );
} );

describe( 'recovery vs traffic block', () => {
	it( 'does not fire NO_PROGRESS while traffic stall is suppressed', () => {
		const detector = new StuckDetector();
		let reason = null;
		for ( let tick = 0; tick < 200; tick ++ ) {
			reason = detector.update( {
				speed: 0.2,
				throttle: 1,
				progressDelta: 0,
				lateralError: 0,
				trackWidth: 3.2,
				wrongWayTicks: 0,
				headingDot: 0.9,
				contacts: 0,
				raceActive: true,
				patienceTicks: 40,
				suppressTrafficStall: true,
			} );
			if ( reason ) break;
		}
		expect( reason ).toBeNull();
	} );

	it( 'early-exits recovery after healthy forward motion', () => {
		const profile = resolveBotProfile( 'expert', 'control', { testMode: true } );
		expect( profile.recoveryHealthyEarlyExit ).toBe( true );
		const recovery = new BotRecoveryController( { botId: 1001 } );
		recovery.state = 'REVERSE';
		recovery.reason = 'NO_PROGRESS';
		recovery.stateTicks = 0;
		recovery._healthyExitTicks = 0;
		let last = null;
		for ( let tick = 0; tick < 20; tick ++ ) {
			last = recovery.update( {
				normalInput: { throttle: 1, brake: 0, steer: 0, handbrake: false, resetRequest: false },
				normalSteer: 0,
				speed: 2,
				progressDelta: 0.08,
				lateralError: 0.1,
				trackWidth: 3.2,
				headingDot: 0.85,
				headingError: 0,
				yawRate: 0,
				wrongWayTicks: 0,
				contacts: 0,
				profile,
				raceActive: true,
				worldPosition: { x: tick, z: 0 },
			} );
			if ( last.state === 'NORMAL' ) break;
		}
		expect( last.state ).toBe( 'NORMAL' );
	} );
} );

describe( 'bypass geometry and contact rules', () => {
	it( 'uses profile target clearance for the bypass offset', () => {
		const expert = resolveBotProfile( 'expert', 'control', { testMode: true } );
		const easy = resolveBotProfile( 'easy', 'control', { testMode: true } );
		const self = vehicle( 1001, 10, 0, 5 );
		const obstacle = vehicle( 0, 16, 0, 0 );
		expect( bypassTargetOffset( self, obstacle, 1, 2.5, 2.5, expert ) )
			.toBeCloseTo( 1 + expert.bypassTargetClearance, 5 );
		expect( bypassTargetOffset( self, obstacle, 1, 2.5, 2.5, easy ) )
			.toBeCloseTo( 1 + easy.bypassTargetClearance, 5 );
	} );

	it( 'wires peer-contact profile knobs into side classification', () => {
		const profile = resolveBotProfile( 'expert', 'control', { testMode: true } );
		expect( profile.bypassPeerContactEnabled ).toBe( true );
		expect( profile.bypassPeerContactRiskLimit ).toBe( 0.78 );
		expect( profile.bypassPeerContactBudgetTicks ).toBe( 20 );
		const self = vehicle( 1001, 8, 0, 8 );
		const obstacle = vehicle( 0, 14, 0, 0 );
		const peer = vehicle( 1002, 11, 1.2, 7 );
		const sides = evaluateBypassSides( {
			track,
			self,
			obstacle,
			opponents: [ self, obstacle, peer ],
			profile,
			usableLeft: 2.4,
			usableRight: 2.4,
			peerWaitReady: true,
		} );
		expect( [ 'SAFE', 'CONTROLLED_CONTACT', 'FORBIDDEN' ] ).toContain(
			sides[ 1 ].candidateClass,
		);
		if ( sides[ 1 ].candidateClass === 'CONTROLLED_CONTACT' ) {
			expect( sides[ 1 ].peerContactTargetId ).toBe( 1002 );
		}
	} );

	it( 'forbids controlled contact into a stationary target under control', () => {
		const profile = resolveBotProfile( 'expert', 'control', { testMode: true } );
		const self = vehicle( 1001, 10, 0, 8, { headingDot: 0.95 } );
		const target = vehicle( 0, 14, 0.2, 0, { headingDot: 1 } );
		const klass = classifyPassCandidate( {
			candidate: {
				offset: 0.25,
				edgeClearance: 1,
				collisionRisk: 0.5,
				corridorBlocked: true,
			},
			self,
			target,
			profile,
			trackHalfWidth: 2.5,
			attackTargetId: 0,
			defendingOverlap: false,
			contactBudgetRemaining: 20,
			pairOnCooldown: false,
		} );
		expect( klass ).toBe( 'FORBIDDEN' );
	} );
} );
