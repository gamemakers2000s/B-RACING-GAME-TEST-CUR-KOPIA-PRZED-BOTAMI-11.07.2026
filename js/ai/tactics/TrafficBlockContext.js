import { CONTACT_CANDIDATE_CLASSES, VEHICLE_COLLISION_RADIUS } from '../config/BotConstants.js';
import { signedTrackDelta } from './ContactPolicy.js';
import { evaluateCollisionRisk } from './CollisionRiskEvaluator.js';

export const TRAFFIC_BLOCK_GAP_MAX = 12;
export const TRAFFIC_BLOCK_SPEED_MAX = 0.75;
export const TRAFFIC_BLOCK_HEADING_MIN = 0.45;
export const BYPASS_COMPLETE_REAR_GAP = 3;
export const BYPASS_COMPLETE_HOLD_TICKS = 15;
export const BYPASS_COMMIT_LATERAL = 0.35;
export const BYPASS_CORRIDOR_FORBIDDEN_RISK = 0.92;
export const BYPASS_LENGTH_SLACK = 0.25;
export const BYPASS_BRAKE_DELTA = 0.35;
export const BYPASS_SAFE_TIME_SLACK = 0.2;

/** @deprecated Prefer profile.bypassTargetClearance */
export const BYPASS_LATERAL_CLEARANCE = 0.34;

/**
 * @param {any} profile
 */
export function bypassParams( profile = {} ) {
	return {
		confirmTicks: profile.bypassStationaryConfirmTicks ?? 9,
		detectClearance: profile.bypassDetectClearance ?? 0.4,
		targetClearance: profile.bypassTargetClearance ?? 0.34,
		releaseClearance: profile.bypassReleaseClearance ?? 0.24,
		confirmClearance: profile.bypassConfirmClearance ?? 0.3,
		laneChangeSeconds: profile.bypassLaneChangeSeconds ?? 0.65,
		timeBuffer: profile.bypassTimeBuffer ?? 0.3,
		minApproachSpeed: profile.bypassMinApproachSpeed ?? 0,
		peerContactEnabled: profile.bypassPeerContactEnabled === true,
		peerRiskLimit: profile.bypassPeerContactRiskLimit ?? 0.78,
		peerClosingMax: profile.bypassPeerContactClosingMax ?? 2.5,
		peerWaitTicks: profile.bypassPeerContactWaitTicks ?? 0,
		peerBudgetTicks: profile.bypassPeerContactBudgetTicks ?? 20,
		peerAngleMaxDeg: profile.bypassPeerContactAngleMaxDeg ?? 15,
	};
}

/**
 * @param {Map<number, number>} stationaryTicksById
 * @param {readonly any[]} vehicles
 */
export function updateStationaryTicks( stationaryTicksById, vehicles ) {
	const seen = new Set();
	for ( const vehicle of vehicles ) {
		if ( ! vehicle.isActive ) continue;
		seen.add( vehicle.id );
		if ( vehicle.speed <= TRAFFIC_BLOCK_SPEED_MAX ) {
			stationaryTicksById.set(
				vehicle.id,
				( stationaryTicksById.get( vehicle.id ) ?? 0 ) + 1,
			);
		} else {
			stationaryTicksById.set( vehicle.id, 0 );
		}
	}
	for ( const id of [ ...stationaryTicksById.keys() ] ) {
		if ( ! seen.has( id ) ) stationaryTicksById.delete( id );
	}
}

/**
 * @param {{
 *   self: any,
 *   vehicles: readonly any[],
 *   trackLength: number,
 *   closed?: boolean,
 *   trackWidth: number,
 *   stationaryTicksById: Map<number, number>,
 *   profile?: any,
 * }} value
 */
export function detectTrafficBlock( value ) {
	const { self, vehicles, trackLength, trackWidth, stationaryTicksById } = value;
	const params = bypassParams( value.profile );
	if ( ( self.headingDot ?? 1 ) < TRAFFIC_BLOCK_HEADING_MIN ) return null;
	if ( Math.abs( self.lateralError ?? 0 ) > trackWidth + 0.35 ) return null;

	const speedAwareConfirm = value.self.speed >= 8
		? Math.max( 1, Math.ceil( params.confirmTicks * 0.35 ) )
		: value.self.speed >= 5
			? Math.max( 2, Math.ceil( params.confirmTicks * 0.55 ) )
			: params.confirmTicks;
	let best = null;
	let bestGap = Infinity;
	for ( const vehicle of vehicles ) {
		if ( vehicle.id === self.id || ! vehicle.isActive ) continue;
		const gap = signedTrackDelta( self.trackS, vehicle.trackS, trackLength, value.closed );
		if ( gap <= 0.05 || gap > TRAFFIC_BLOCK_GAP_MAX || gap >= bestGap ) continue;
		const stationaryTicks = stationaryTicksById.get( vehicle.id ) ?? 0;
		if ( vehicle.speed > TRAFFIC_BLOCK_SPEED_MAX ) continue;
		if ( stationaryTicks < speedAwareConfirm ) continue;
		bestGap = gap;
		best = { vehicle, gap, stationaryTicks };
	}
	if ( ! best ) return null;

	const lateralSep = Math.abs( ( self.lateralError ?? 0 ) - best.vehicle.lateralError );
	const radiusSelf = self.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
	const radiusTarget = best.vehicle.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
	const blocksCorridor = lateralSep
		< radiusSelf + radiusTarget + params.detectClearance + 0.1;
	if ( ! blocksCorridor ) return null;

	return {
		obstacle: best.vehicle,
		gap: best.gap,
		stationaryTicks: best.stationaryTicks,
		blocksCorridor: true,
		reason: 'STATIONARY_AHEAD',
	};
}

/**
 * @param {any} self
 * @param {any} obstacle
 * @param {-1|1} side
 * @param {number} usableLeft
 * @param {number} usableRight
 * @param {any} [profile]
 */
export function bypassTargetOffset( self, obstacle, side, usableLeft, usableRight, profile ) {
	const params = bypassParams( profile );
	const radiusSelf = self.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
	const radiusTarget = obstacle.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
	const separation = radiusSelf + radiusTarget + params.targetClearance;
	const raw = obstacle.lateralError + side * separation;
	return Math.max( - usableLeft, Math.min( usableRight, raw ) );
}

/**
 * Corridor risk excluding the stationary obstacle (checked via predictive model).
 * @param {{
 *   track: import('../track/TrackNavigationModel.js').TrackNavigationModel,
 *   self: any,
 *   opponents: readonly any[],
 *   targetOffset: number,
 *   profile: any,
 * }} value
 */
export function evaluateBypassCorridorRisk( value ) {
	const params = bypassParams( value.profile );
	return evaluateCollisionRisk( {
		track: value.track,
		self: value.self,
		opponents: /** @type {any[]} */ ( [ ...value.opponents ] ),
		targetOffset: value.targetOffset,
		safetyMargin: value.profile.collisionSafetyMargin,
		laneChangeSeconds: params.laneChangeSeconds,
	} ).risk;
}

function headingAngleDeg( a, b ) {
	// Approximate relative yaw from forward vectors when available.
	if ( a.forward && b.forward ) {
		const fDot = Math.max( - 1, Math.min( 1,
			a.forward.x * b.forward.x + a.forward.z * b.forward.z,
		) );
		return Math.acos( fDot ) * ( 180 / Math.PI );
	}
	return Math.acos( Math.min( Math.abs( a.headingDot ?? 1 ), Math.abs( b.headingDot ?? 1 ) ) )
		* ( 180 / Math.PI );
}

/**
 * Classify a bypass side: stationary target never allows contact.
 * @param {{
 *   track: import('../track/TrackNavigationModel.js').TrackNavigationModel,
 *   self: any,
 *   obstacle: any,
 *   opponents: readonly any[],
 *   profile: any,
 *   usableLeft: number,
 *   usableRight: number,
 *   peerWaitReady?: boolean,
 * }} value
 */
export function evaluateBypassSides( value ) {
	const params = bypassParams( value.profile );
	const others = value.opponents.filter( ( vehicle ) => (
		vehicle.id !== value.self.id && vehicle.id !== value.obstacle.id
	) );
	const sides = /** @type {Array<-1|1>} */ ( [ - 1, 1 ] );
	/** @type {Record<string, any>} */
	const bySide = {};
	for ( const side of sides ) {
		const offset = bypassTargetOffset(
			value.self,
			value.obstacle,
			side,
			value.usableLeft,
			value.usableRight,
			value.profile,
		);
		const edgeForbidden = side < 0
			? offset <= - value.usableLeft + 0.02
			: offset >= value.usableRight - 0.02;
		// Walls + parallel traffic only — exclude stationary obstacle.
		const peerRisk = evaluateBypassCorridorRisk( {
			track: value.track,
			self: value.self,
			opponents: others,
			targetOffset: offset,
			profile: value.profile,
		} );
		let candidateClass = /** @type {string} */ ( CONTACT_CANDIDATE_CLASSES.SAFE );
		let peerContactTargetId = null;
		if ( edgeForbidden || peerRisk >= BYPASS_CORRIDOR_FORBIDDEN_RISK ) {
			candidateClass = CONTACT_CANDIDATE_CLASSES.FORBIDDEN;
		} else if ( peerRisk > ( value.profile.passRiskLimit ?? 0.55 ) ) {
			const nearestPeer = others
				.map( ( peer ) => ( {
					peer,
					gap: Math.abs( signedTrackDelta(
						value.self.trackS,
						peer.trackS,
						value.track.length,
						value.track.closed,
					) ),
					lat: Math.abs( offset - peer.lateralError ),
				} ) )
				.filter( ( row ) => row.gap < 8 && row.lat < 2.2 )
				.sort( ( a, b ) => a.gap - b.gap || a.lat - b.lat )[ 0 ];
			const peer = nearestPeer?.peer;
			const closing = peer ? value.self.speed - peer.speed : 0;
			const angle = peer ? headingAngleDeg( value.self, peer ) : 99;
			const peerRecovering = peer && peer.recoveryState
				&& peer.recoveryState !== 'NORMAL'
				&& peer.recoveryState !== 'COOLDOWN';
			const contactOk = params.peerContactEnabled
				&& peer
				&& ! peerRecovering
				&& peerRisk <= params.peerRiskLimit
				&& Math.abs( closing ) <= params.peerClosingMax
				&& angle <= params.peerAngleMaxDeg
				&& ( params.peerWaitTicks <= 0 || value.peerWaitReady === true );
			if ( contactOk ) {
				candidateClass = CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT;
				peerContactTargetId = peer.id;
			} else {
				candidateClass = CONTACT_CANDIDATE_CLASSES.FORBIDDEN;
			}
		}
		bySide[ String( side ) ] = {
			offset,
			risk: peerRisk,
			forbidden: candidateClass === CONTACT_CANDIDATE_CLASSES.FORBIDDEN,
			candidateClass,
			peerContactTargetId,
		};
	}
	return {
		[ - 1 ]: bySide[ '-1' ],
		[ 1 ]: bySide[ '1' ],
	};
}

/**
 * Predictive longitudinal limit vs a stationary obstacle.
 * @param {{
 *   self: any,
 *   obstacle: any,
 *   targetOffset: number,
 *   gap: number,
 *   profile: any,
 * }} value
 */
export function computeBypassSpeedPlan( value ) {
	const params = bypassParams( value.profile );
	const radiusSelf = value.self.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
	const radiusTarget = value.obstacle.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
	const needed = radiusSelf + radiusTarget + params.releaseClearance;
	const physicalNeeded = radiusSelf + radiusTarget;
	const currentSep = Math.abs( value.self.lateralError - value.obstacle.lateralError );
	const remaining = Math.max( 0, needed - currentSep );
	const lateralDelta = Math.abs( value.targetOffset - value.self.lateralError );
	const minLateralSpeed = params.laneChangeSeconds <= 0.4 ? 1.6 : 0.55;
	const plannedLateralSpeed = Math.max(
		minLateralSpeed,
		Math.max( remaining, lateralDelta ) / Math.max( 0.12, params.laneChangeSeconds ),
	);
	const timeToClear = remaining <= 1e-3 ? 0 : remaining / plannedLateralSpeed;
	const usableGap = value.gap
		- ( value.self.length + value.obstacle.length ) * 0.5
		- BYPASS_LENGTH_SLACK;
	const closing = Math.max( 0.05, value.self.speed - value.obstacle.speed );
	// Already alongside / past longitudinally → no forward impact with the obstacle.
	const timeToImpact = usableGap <= 0 ? Number.POSITIVE_INFINITY : usableGap / closing;
	const physicallyClear = currentSep >= physicalNeeded + 0.16;
	const clearEnough = currentSep >= needed - 1e-3;
	const canHoldPace = clearEnough
		|| timeToClear + params.timeBuffer <= timeToImpact + 1e-6;
	/** @type {number} */
	let bypassSpeedLimit;
	let brakeReason = null;
	if ( canHoldPace ) {
		bypassSpeedLimit = Number.POSITIVE_INFINITY;
	} else if ( usableGap <= 0 ) {
		// Finish the lateral move while rolling; stay gentle until spheres clear.
		// Do not apply minApproachSpeed here — packed spawn starts already alongside.
		bypassSpeedLimit = physicallyClear
			? Number.POSITIVE_INFINITY
			: Math.max( 1.6, value.obstacle.speed + 0.6 + remaining * 1.2 );
		if (
			Number.isFinite( bypassSpeedLimit )
			&& bypassSpeedLimit < value.self.speed - BYPASS_BRAKE_DELTA
		) {
			brakeReason = 'LATERAL_FINISH';
		}
	} else {
		bypassSpeedLimit = value.obstacle.speed
			+ usableGap / Math.max( 0.08, timeToClear + params.timeBuffer );
		if ( params.minApproachSpeed > 0 ) {
			bypassSpeedLimit = Math.max( bypassSpeedLimit, params.minApproachSpeed );
		}
		if ( ! physicallyClear && usableGap < 2.2 ) {
			bypassSpeedLimit = Math.min(
				bypassSpeedLimit,
				Math.max( 2.5, value.obstacle.speed + usableGap * 1.1 ),
			);
		}
		if ( bypassSpeedLimit < value.self.speed - BYPASS_BRAKE_DELTA ) {
			brakeReason = 'PREDICTIVE_CLEARANCE';
		}
	}
	return {
		lateralClearanceRemaining: remaining,
		bypassTargetClearance: params.targetClearance,
		timeToLateralClear: timeToClear,
		timeToImpact,
		bypassSpeedLimit,
		brakeReason,
		canHoldPace,
	};
}

/**
 * Minimum center gap to a same-side lane leader.
 * @param {any} self
 * @param {any} leader
 */
export function laneLeaderMinGap( self, leader ) {
	return ( self.length + leader.length ) * 0.5 + 0.6 + 0.12 * self.speed;
}

/**
 * @param {{
 *   self: any,
 *   leader: any,
 *   trackLength: number,
 *   closed?: boolean,
 * }} value
 */
export function laneLeaderSpeedLimit( value ) {
	const gap = signedTrackDelta(
		value.self.trackS,
		value.leader.trackS,
		value.trackLength,
		value.closed,
	);
	const minGap = laneLeaderMinGap( value.self, value.leader );
	if ( gap <= 0.05 ) return value.leader.speed;
	if ( gap >= minGap + 1.5 ) return Number.POSITIVE_INFINITY;
	const slack = Math.max( 0.2, gap - minGap * 0.55 );
	return value.leader.speed + slack * 0.85;
}

/**
 * @param {{
 *   self: any,
 *   vehicles: readonly any[],
 *   trackLength: number,
 *   closed?: boolean,
 *   profile?: any,
 * }} value
 */
export function hasProvisionalSlowBlock( value ) {
	const params = bypassParams( value.profile );
	if ( ( value.self.headingDot ?? 1 ) < TRAFFIC_BLOCK_HEADING_MIN ) return false;
	for ( const vehicle of value.vehicles ) {
		if ( vehicle.id === value.self.id || ! vehicle.isActive ) continue;
		const gap = signedTrackDelta(
			value.self.trackS,
			vehicle.trackS,
			value.trackLength,
			value.closed,
		);
		if ( gap <= 0.05 || gap > TRAFFIC_BLOCK_GAP_MAX ) continue;
		if ( vehicle.speed > TRAFFIC_BLOCK_SPEED_MAX ) continue;
		const lateralSep = Math.abs( ( value.self.lateralError ?? 0 ) - vehicle.lateralError );
		const radiusSelf = value.self.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
		const radiusTarget = vehicle.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
		if ( lateralSep < radiusSelf + radiusTarget + params.detectClearance + 0.35 ) {
			return true;
		}
	}
	return false;
}
