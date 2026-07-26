import {
	BOT_TACTICAL_STATES,
	CONTACT_CANDIDATE_CLASSES,
	PRESSURE_ABORT_REASONS,
	PRESSURE_PHASES,
	VEHICLE_COLLISION_RADIUS,
} from '../config/BotConstants.js';
import {
	classifyPassCandidate,
	estimatePassTimeSeconds,
	relativeClosingSpeed,
	signedTrackDelta,
	trafficStyleFromIndex,
} from './ContactPolicy.js';
import { LocalTrajectoryPlanner } from './LocalTrajectoryPlanner.js';
import {
	BYPASS_BRAKE_DELTA,
	BYPASS_COMPLETE_HOLD_TICKS,
	BYPASS_COMPLETE_REAR_GAP,
	bypassParams,
	bypassTargetOffset,
	computeBypassSpeedPlan,
	laneLeaderSpeedLimit,
} from './TrafficBlockContext.js';

const IMMINENT_COLLISION_RISK = 0.9;
const PASS_CANDIDATE_MINIMUM_NORMALIZED_OFFSET = 0.4;
const PASS_EDGE_CONTROL_BUFFER = 0.25;
const DEFENSE_RELEASE_DISTANCE = 12;
const DEFENSE_OVERLAP_DISTANCE = 1.5;
const MAX_AVOID_COMMITMENT_TICKS = 30;
const CONTACT_ABORT_HEADING_DOT = 0.65;
const CONTACT_ABORT_SPEED_LOSS = 4;

function findNearestAhead( self, vehicles, trackLength, closed = true ) {
	let best = null;
	let bestGap = Infinity;
	for ( const vehicle of vehicles ) {
		if ( vehicle.id === self.id || ! vehicle.isActive ) continue;
		const gap = signedTrackDelta( self.trackS, vehicle.trackS, trackLength, closed );
		if ( gap <= 0.05 || gap >= bestGap ) continue;
		bestGap = gap;
		best = vehicle;
	}
	return best ? { vehicle: best, gap: bestGap } : null;
}

function findNearestBehind( self, vehicles, trackLength, closed = true ) {
	let best = null;
	let bestGap = Infinity;
	for ( const vehicle of vehicles ) {
		if ( vehicle.id === self.id || ! vehicle.isActive ) continue;
		const delta = signedTrackDelta( self.trackS, vehicle.trackS, trackLength, closed );
		const gap = - delta;
		if ( gap <= 0.05 || gap >= bestGap ) continue;
		bestGap = gap;
		best = vehicle;
	}
	return best ? { vehicle: best, gap: bestGap } : null;
}

function centerCandidate( candidates ) {
	return candidates.reduce( ( best, candidate ) => (
		Math.abs( candidate.offset ) < Math.abs( best.offset ) ? candidate : best
	), candidates[ 0 ] );
}

function candidateAtOffset( candidates, offset ) {
	return candidates.reduce( ( best, candidate ) => (
		Math.abs( candidate.offset - offset ) < Math.abs( best.offset - offset )
			? candidate
			: best
	), candidates[ 0 ] );
}

function minimumCorridorRisk( candidates, side ) {
	const matching = candidates.filter( ( candidate ) => (
		side < 0
			? candidate.normalizedOffset <= - PASS_CANDIDATE_MINIMUM_NORMALIZED_OFFSET
			: candidate.normalizedOffset >= PASS_CANDIDATE_MINIMUM_NORMALIZED_OFFSET
	) );
	return matching.length > 0
		? Math.min( ...matching.map( ( candidate ) => candidate.collisionRisk ) )
		: 1;
}

function safeFollowingGap( profile ) {
	return 3.5 + profile.collisionSafetyMargin * 1.7;
}

function followingSpeedLimit( self, ahead, profile ) {
	const safeGap = safeFollowingGap( profile );
	return ahead.gap >= safeGap
		? ahead.vehicle.speed + Math.min( 4, ( ahead.gap - safeGap ) * 0.65 )
		: Math.max( 0, ahead.vehicle.speed - ( safeGap - ahead.gap ) * 0.9 );
}

function lateralSafetyDistance( self, opponent, profile ) {
	return ( self.width + opponent.width ) * 0.5 + profile.collisionSafetyMargin * 0.35;
}

export class TacticalController {

	/**
	 * @param {{ tieBreaker?: number, styleIndex?: number }} [options]
	 */
	constructor( options = {} ) {
		/** @type {string} */
		this.state = BOT_TACTICAL_STATES.RACE;
		this.targetOffset = 0;
		this.commitmentTicks = 0;
		this.prepareTicks = 0;
		this.passTicks = 0;
		this.passCooldownTicks = 0;
		this.passBestDelta = Infinity;
		this.passStallTicks = 0;
		this.passSideSwitches = 0;
		this.passConfirmTicks = 0;
		this.committedPassOffset = null;
		this.passCorridorCommitted = false;
		this.noSafeCorridorTicks = 0;
		this.noSafeCorridorTargetId = null;
		this.pressureFallbackReason = null;
		this.targetVehicleId = null;
		this.passSide = 0;
		this.tieBreaker = options.tieBreaker ?? 0;
		this.styleIndex = options.styleIndex ?? ( Math.abs( this.tieBreaker ) % 5 );
		this.style = trafficStyleFromIndex( this.styleIndex );
		this.defenseTargetId = null;
		this.defenseUsedTargetId = null;
		this.defenseCooldownTicks = 0;
		this.defenseTicks = 0;
		this.completedPassTargetId = null;
		this.abortedPassTargetId = null;
		this.contactIntent = false;
		this.contactTargetId = null;
		this.contactBudgetRemaining = 0;
		/** @type {string} */
		this.candidateClass = /** @type {string} */ ( CONTACT_CANDIDATE_CLASSES.SAFE );
		this.relativeClosingSpeed = 0;
		/** @type {Map<number, number>} */
		this._pairCooldown = new Map();
		this._pairContactTicks = new Map();
		this._contactSpeedBaseline = null;
		/** @type {string} */
		this.pressurePhase = PRESSURE_PHASES.NONE;
		/** @type {number | null} */
		this.pressureTargetId = null;
		/** @type {string | null} */
		this.pressureAbortReason = null;
		this._holdOffsetAfterAbort = null;
		this._holdAbortTicks = 0;
		this.obstacleTargetId = null;
		this.obstacleGap = Infinity;
		this.obstacleStationaryTicks = 0;
		this.bypassSide = 0;
		this.bypassQueueRank = 0;
		this.bypassCorridorRisk = 1;
		this.bypassLaneLeaderId = null;
		this.bypassCorridorClass = CONTACT_CANDIDATE_CLASSES.SAFE;
		this.bypassTargetClearance = 0;
		this.lateralClearanceRemaining = 0;
		this.timeToLateralClear = 0;
		this.timeToImpact = Infinity;
		this.bypassSpeedLimit = Infinity;
		this.brakeReason = null;
		this.peerContactTargetId = null;
		this.trafficBlockReason = null;
		this.recoverySuppressedByTraffic = false;
		this.completedBypassTargetId = null;
		this.abortedBypassTargetId = null;
		this._bypassClearTicks = 0;
		this._bypassWaitTicks = 0;
		this._peerContactTicks = 0;
		this._peerContactStartSpeed = null;
		this.planner = new LocalTrajectoryPlanner();
	}

	/**
	 * @param {{
	 *   track: import('../track/TrackNavigationModel.js').TrackNavigationModel,
	 *   self: any,
	 *   vehicles: any[],
	 *   profile: any,
	 *   desiredSpeed: number,
	 *   preferredOffset?: number,
	 *   bypassAssignment?: any,
	 * }} context
	 */
	update( context ) {
		if (
			this.pressurePhase === PRESSURE_PHASES.CLEAR
			&& this.state !== BOT_TACTICAL_STATES.PREPARE_OVERTAKE
			&& this.state !== BOT_TACTICAL_STATES.OVERTAKE_LEFT
			&& this.state !== BOT_TACTICAL_STATES.OVERTAKE_RIGHT
		) {
			this._endPressure();
		}
		this.completedPassTargetId = null;
		this.abortedPassTargetId = null;
		this.completedBypassTargetId = null;
		this.abortedBypassTargetId = null;
		this.recoverySuppressedByTraffic = false;
		if ( this.defenseCooldownTicks > 0 ) this.defenseCooldownTicks --;
		if ( this.passCooldownTicks > 0 ) this.passCooldownTicks --;
		for ( const [ id, ticks ] of [ ...this._pairCooldown.entries() ] ) {
			if ( ticks <= 1 ) this._pairCooldown.delete( id );
			else this._pairCooldown.set( id, ticks - 1 );
		}

		const style = context.profile.trafficStyleEnabled
			? this.style
			: trafficStyleFromIndex( 2 );
		const patienceMul = style.patienceMultiplier;
		const opponents = context.vehicles.filter( ( vehicle ) => vehicle.id !== context.self.id );
		const ahead = findNearestAhead(
			context.self,
			opponents,
			context.track.length,
			context.track.closed,
		);
		const behind = findNearestBehind(
			context.self,
			opponents,
			context.track.length,
			context.track.closed,
		);
		const pathPoint = context.track.sampleAtS( context.self.trackS );
		const usableHalfWidth = Math.max(
			0.5,
			Math.min( pathPoint.leftWidth, pathPoint.rightWidth )
				- context.profile.edgeSafetyMargin,
		);
		const usableLeft = Math.max(
			0.2,
			pathPoint.leftWidth - context.profile.edgeSafetyMargin,
		);
		const usableRight = Math.max(
			0.2,
			pathPoint.rightWidth - context.profile.edgeSafetyMargin,
		);
		const preferredOffset = Number.isFinite( context.preferredOffset )
			? context.preferredOffset
			: context.profile.trafficStyleEnabled
				? style.lateralBiasFactor * usableHalfWidth
				: undefined;
		const bypassActive = this.state === BOT_TACTICAL_STATES.BYPASS_OBSTACLE
			|| this.state === BOT_TACTICAL_STATES.QUEUE_FOR_BYPASS;
		const planProfile = bypassActive
			? {
				...context.profile,
				laneChangeSeconds: bypassParams( context.profile ).laneChangeSeconds,
			}
			: context.profile;
		const plan = this.planner.plan( {
			track: context.track,
			self: context.self,
			opponents,
			profile: planProfile,
			previousOffset: this.targetOffset,
			preferredOffset,
			tieBreaker: this.tieBreaker,
			attackTargetId: this.targetVehicleId ?? ahead?.vehicle.id ?? null,
		} );
		const center = centerCandidate( plan.candidates );
		const corridorRiskLeft = minimumCorridorRisk( plan.candidates, - 1 );
		const corridorRiskRight = minimumCorridorRisk( plan.candidates, 1 );

		const activeBypass = this._continueBypass( context, plan, {
			corridorRiskLeft,
			corridorRiskRight,
			usableLeft,
			usableRight,
			usableHalfWidth,
		} );
		if ( activeBypass ) return activeBypass;

		const assignment = context.profile.stationaryBypassEnabled === false
			? null
			: context.bypassAssignment ?? null;
		if ( assignment && assignment.obstacleId != null ) {
			const started = this._startBypass( context, plan, assignment, {
				corridorRiskLeft,
				corridorRiskRight,
				usableLeft,
				usableRight,
				usableHalfWidth,
			} );
			if ( started ) return started;
		}

		const activePass = this._continuePass( context, plan, ahead, {
			corridorRiskLeft,
			corridorRiskRight,
			usableHalfWidth,
			style,
			patienceMul,
		} );
		if ( activePass ) return activePass;

		const activeDefense = this._continueDefense( context, plan, ahead, {
			corridorRiskLeft,
			corridorRiskRight,
		} );
		if ( activeDefense ) return activeDefense;

		if ( this._holdOffsetAfterAbort !== null ) {
			this._holdAbortTicks ++;
			const holdTarget = ahead?.vehicle;
			const separated = ! holdTarget || Math.abs(
				context.self.lateralError - holdTarget.lateralError,
			) >= lateralSafetyDistance( context.self, holdTarget, context.profile );
			if ( separated || this._holdAbortTicks > 90 ) {
				this._holdOffsetAfterAbort = null;
				this._holdAbortTicks = 0;
			} else {
				this.state = BOT_TACTICAL_STATES.FOLLOW;
				this.targetOffset = this._holdOffsetAfterAbort;
				this.targetVehicleId = holdTarget?.id ?? null;
				return this._result(
					followingSpeedLimit( context.self, ahead, context.profile ),
					plan,
					ahead,
					candidateAtOffset( plan.candidates, this.targetOffset ),
					corridorRiskLeft,
					corridorRiskRight,
				);
			}
		}

		const stoppedObstacle = Boolean( ahead && ahead.vehicle.speed < 1.25 && ahead.gap < 9 );
		const paceAdvantage = ahead ? context.desiredSpeed - ahead.vehicle.speed : - Infinity;
		const basePassEligible = Boolean(
			ahead
			&& this.passCooldownTicks <= 0
			&& ahead.gap < context.profile.attackDistance
			&& ( paceAdvantage >= context.profile.minimumPassSpeedAdvantage || stoppedObstacle )
			&& ! this._isRecovering( ahead.vehicle )
		);
		const candidateOptions = ahead ? {
			usableHalfWidth,
			style,
			attackTargetId: ahead.vehicle.id,
			defendingOverlap: false,
			allowControlledFallback: false,
		} : null;
		const safePassCandidates = basePassEligible && ahead
			? this._passCandidates(
				plan,
				context.self,
				ahead.vehicle,
				context.profile,
				candidateOptions,
			)
			: [];
		if ( basePassEligible && ahead && safePassCandidates.length === 0 && ! stoppedObstacle ) {
			if ( this.noSafeCorridorTargetId === ahead.vehicle.id ) this.noSafeCorridorTicks ++;
			else {
				this.noSafeCorridorTargetId = ahead.vehicle.id;
				this.noSafeCorridorTicks = 1;
			}
		} else {
			this.noSafeCorridorTargetId = null;
			this.noSafeCorridorTicks = 0;
		}
		const pressureDelay = Math.max( 0, context.profile.pressureFallbackDelayTicks ?? 0 );
		const pressureReady = this.noSafeCorridorTicks >= pressureDelay;
		const passCandidates = safePassCandidates.length > 0
			? safePassCandidates
			: basePassEligible && ahead && pressureReady && candidateOptions
				? this._passCandidates(
					plan,
					context.self,
					ahead.vehicle,
					context.profile,
					{ ...candidateOptions, allowControlledFallback: true },
				)
				: [];
		const canOvertake = Boolean(
			basePassEligible
			&& passCandidates.length > 0
		);
		if ( canOvertake ) {
			const selected = passCandidates[ 0 ];
			this.state = BOT_TACTICAL_STATES.PREPARE_OVERTAKE;
			this.targetVehicleId = ahead.vehicle.id;
			this.targetOffset = selected.offset;
			this.committedPassOffset = selected.offset;
			this.passCorridorCommitted = true;
			this.pressureFallbackReason = selected.candidateClass === CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT
				? `NO_SAFE_CORRIDOR_${ pressureDelay }_TICKS`
				: null;
			this.passSide = selected.offset < ahead.vehicle.lateralError ? - 1 : 1;
			this.prepareTicks = Math.max( 0, context.profile.overtakePrepareTicks - 1 );
			this.passTicks = 0;
			this.passBestDelta = ahead.gap;
			this.passStallTicks = 0;
			this.passSideSwitches = 0;
			this.passConfirmTicks = 0;
			this.commitmentTicks = context.profile.trajectoryCommitmentTicks;
			this._beginContactBudget( ahead.vehicle.id, context.profile, selected.candidateClass );
			return this._result(
				this._passSpeedLimit( context.self, ahead, context.profile, selected.candidateClass ),
				plan,
				ahead,
				selected,
				corridorRiskLeft,
				corridorRiskRight,
			);
		}

		if ( center.collisionRisk > IMMINENT_COLLISION_RISK ) {
			const selected = plan.candidates.slice().sort( ( a, b ) => (
				a.collisionRisk - b.collisionRisk
				|| b.minimumDistance - a.minimumDistance
				|| Math.abs( a.offset - context.self.lateralError )
					- Math.abs( b.offset - context.self.lateralError )
			) )[ 0 ];
			this.state = BOT_TACTICAL_STATES.AVOID_COLLISION;
			this.targetOffset = selected.offset;
			this.targetVehicleId = ahead?.vehicle.id ?? null;
			this.commitmentTicks = Math.min(
				MAX_AVOID_COMMITMENT_TICKS,
				context.profile.trajectoryCommitmentTicks,
			);
			this._clearContactIntent();
			return this._result(
				Math.max( 1.35, context.self.speed * 0.58 ),
				plan,
				ahead,
				selected,
				corridorRiskLeft,
				corridorRiskRight,
			);
		}

		const defense = this._startDefense( context, plan, ahead, behind, {
			corridorRiskLeft,
			corridorRiskRight,
		} );
		if ( defense ) return defense;

		if ( ahead && ahead.gap < context.profile.attackDistance ) {
			this.state = BOT_TACTICAL_STATES.FOLLOW;
			this.targetVehicleId = ahead.vehicle.id;
			// Absolute fight offset relative to the leader — never accumulate bias.
			const fightBias = context.profile.trafficStyleEnabled
				? style.lateralBiasFactor * usableHalfWidth * 0.35
				: 0;
			this.targetOffset = ahead.vehicle.lateralError + fightBias;
			this._clearContactIntent();
			return this._result(
				followingSpeedLimit( context.self, ahead, context.profile ),
				plan,
				ahead,
				center,
				corridorRiskLeft,
				corridorRiskRight,
			);
		}

		this.targetVehicleId = null;
		this.passSide = 0;
		this.passConfirmTicks = 0;
		this._clearContactIntent();
		this._clearBypassMeta();
		if ( Math.abs( this.targetOffset ) > 0.05 ) {
			this.state = BOT_TACTICAL_STATES.RETURN_TO_LINE;
			this.targetOffset *= 0.92;
		} else {
			this.targetOffset = 0;
			this.state = BOT_TACTICAL_STATES.RACE;
		}
		return this._result(
			Infinity,
			plan,
			ahead,
			candidateAtOffset( plan.candidates, this.targetOffset ),
			corridorRiskLeft,
			corridorRiskRight,
		);
	}

	_clearBypassMeta() {
		this.obstacleTargetId = null;
		this.obstacleGap = Infinity;
		this.obstacleStationaryTicks = 0;
		this.bypassSide = 0;
		this.bypassQueueRank = 0;
		this.bypassCorridorRisk = 1;
		this.bypassLaneLeaderId = null;
		this.bypassCorridorClass = CONTACT_CANDIDATE_CLASSES.SAFE;
		this.bypassTargetClearance = 0;
		this.lateralClearanceRemaining = 0;
		this.timeToLateralClear = 0;
		this.timeToImpact = Infinity;
		this.bypassSpeedLimit = Infinity;
		this.brakeReason = null;
		this.peerContactTargetId = null;
		this.trafficBlockReason = null;
		this._bypassClearTicks = 0;
		this._bypassWaitTicks = 0;
		this._peerContactTicks = 0;
		this._peerContactStartSpeed = null;
	}

	_applyBypassDiagnostics( plan, assignment ) {
		this.bypassLaneLeaderId = assignment?.laneLeaderId ?? null;
		this.bypassCorridorClass = assignment?.corridorClass
			?? CONTACT_CANDIDATE_CLASSES.SAFE;
		this.bypassTargetClearance = plan.bypassTargetClearance;
		this.lateralClearanceRemaining = plan.lateralClearanceRemaining;
		this.timeToLateralClear = plan.timeToLateralClear;
		this.timeToImpact = plan.timeToImpact;
		this.bypassSpeedLimit = Number.isFinite( plan.bypassSpeedLimit )
			? plan.bypassSpeedLimit
			: Infinity;
		this.brakeReason = plan.brakeReason;
		this.peerContactTargetId = assignment?.peerContactTargetId ?? null;
	}

	_resolveBypassSpeedLimit( context, assignment, obstacle, gap, speedPlan ) {
		let limit = speedPlan.bypassSpeedLimit;
		let brakeReason = speedPlan.brakeReason;
		const leader = assignment?.laneLeaderId != null
			? context.vehicles.find( ( vehicle ) => vehicle.id === assignment.laneLeaderId )
			: null;
		if ( leader?.isActive ) {
			const leaderLimit = laneLeaderSpeedLimit( {
				self: context.self,
				leader,
				trackLength: context.track.length,
				closed: context.track.closed,
			} );
			if ( leaderLimit < limit ) {
				limit = leaderLimit;
				if ( leaderLimit < context.self.speed - BYPASS_BRAKE_DELTA && ! brakeReason ) {
					brakeReason = 'LANE_LEADER';
				}
			}
		}
		if ( this.state === BOT_TACTICAL_STATES.QUEUE_FOR_BYPASS && ! leader ) {
			// No legal stream yet — hold gentle forward pace without capping to 3.6.
			limit = Math.min( limit, Math.max( 2.5, context.desiredSpeed * 0.55 ) );
			if ( ! brakeReason && limit < context.self.speed - BYPASS_BRAKE_DELTA ) {
				brakeReason = 'QUEUE_HOLD';
			}
		}
		this.bypassSpeedLimit = Number.isFinite( limit ) ? limit : Infinity;
		this.brakeReason = brakeReason;
		void gap;
		void obstacle;
		return limit;
	}

	_startBypass( context, plan, assignment, corridor ) {
		const obstacle = context.vehicles.find( ( vehicle ) => vehicle.id === assignment.obstacleId );
		if ( ! obstacle?.isActive ) return null;
		const params = bypassParams( context.profile );

		this.obstacleTargetId = obstacle.id;
		this.obstacleGap = assignment.gap;
		this.obstacleStationaryTicks = assignment.stationaryTicks;
		this.trafficBlockReason = assignment.reason ?? 'STATIONARY_AHEAD';
		this.bypassSide = assignment.side || 0;
		this.bypassQueueRank = assignment.queueRank ?? 0;
		this.bypassCorridorRisk = assignment.side < 0
			? assignment.leftRisk
			: assignment.side > 0
				? assignment.rightRisk
				: Math.min( assignment.leftRisk, assignment.rightRisk );
		this.recoverySuppressedByTraffic = true;
		this.targetVehicleId = obstacle.id;

		const targetOffset = assignment.side !== 0
			? ( assignment.targetOffset ?? bypassTargetOffset(
				context.self,
				obstacle,
				assignment.side,
				corridor.usableLeft,
				corridor.usableRight,
				context.profile,
			) )
			: context.self.lateralError;
		this.targetOffset = targetOffset;
		this.passSide = assignment.side || 0;

		if ( assignment.mode === 'queue' || assignment.side === 0 ) {
			this.state = BOT_TACTICAL_STATES.QUEUE_FOR_BYPASS;
		} else {
			this.state = BOT_TACTICAL_STATES.BYPASS_OBSTACLE;
			this._bypassClearTicks = 0;
		}

		const speedPlan = computeBypassSpeedPlan( {
			self: context.self,
			obstacle,
			targetOffset,
			gap: assignment.gap,
			profile: context.profile,
		} );
		this._applyBypassDiagnostics( speedPlan, assignment );
		if (
			assignment.corridorClass === CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT
			&& assignment.peerContactTargetId != null
		) {
			this._syncContactIntent(
				assignment.peerContactTargetId,
				{
					...context.profile,
					contactBudgetTicks: params.peerBudgetTicks,
				},
				CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT,
			);
			this.contactBudgetRemaining = params.peerBudgetTicks;
		} else {
			this._clearContactIntent();
		}

		const selected = candidateAtOffset( plan.candidates, this.targetOffset );
		const speedLimit = this._resolveBypassSpeedLimit(
			context,
			assignment,
			obstacle,
			assignment.gap,
			speedPlan,
		);
		return this._result(
			speedLimit,
			plan,
			{ vehicle: obstacle, gap: assignment.gap },
			selected,
			corridor.corridorRiskLeft,
			corridor.corridorRiskRight,
		);
	}

	_continueBypass( context, plan, corridor ) {
		if (
			this.state !== BOT_TACTICAL_STATES.BYPASS_OBSTACLE
			&& this.state !== BOT_TACTICAL_STATES.QUEUE_FOR_BYPASS
		) return null;

		const assignment = context.bypassAssignment;
		const obstacle = context.vehicles.find( ( vehicle ) => (
			vehicle.id === ( assignment?.obstacleId ?? this.obstacleTargetId )
		) );
		if ( ! obstacle?.isActive ) {
			this.abortedBypassTargetId = this.obstacleTargetId;
			this.state = BOT_TACTICAL_STATES.RETURN_TO_LINE;
			this._clearBypassMeta();
			return null;
		}

		const params = bypassParams( context.profile );
		const gap = signedTrackDelta(
			context.self.trackS,
			obstacle.trackS,
			context.track.length,
			context.track.closed,
		);
		this.obstacleTargetId = obstacle.id;
		this.obstacleGap = gap;
		this.obstacleStationaryTicks = assignment?.stationaryTicks ?? this.obstacleStationaryTicks;
		this.trafficBlockReason = assignment?.reason ?? this.trafficBlockReason;
		this.recoverySuppressedByTraffic = ( context.self.headingDot ?? 1 ) >= 0.45;

		if ( assignment && assignment.mode === 'bypass' && assignment.side !== 0 ) {
			this.state = BOT_TACTICAL_STATES.BYPASS_OBSTACLE;
			this.bypassSide = assignment.side;
			this.bypassQueueRank = assignment.queueRank ?? 0;
			this.passSide = assignment.side;
			this.targetOffset = assignment.targetOffset ?? bypassTargetOffset(
				context.self,
				obstacle,
				assignment.side,
				corridor.usableLeft,
				corridor.usableRight,
				context.profile,
			);
			this.bypassCorridorRisk = assignment.side < 0 ? assignment.leftRisk : assignment.rightRisk;
		} else if ( assignment && ( assignment.mode === 'queue' || assignment.side === 0 ) ) {
			this.state = BOT_TACTICAL_STATES.QUEUE_FOR_BYPASS;
			this.bypassSide = assignment.side || 0;
			this.bypassQueueRank = assignment.queueRank ?? 0;
			this.passSide = assignment.side || 0;
			this.targetOffset = assignment.side !== 0
				? ( assignment.targetOffset ?? bypassTargetOffset(
					context.self,
					obstacle,
					assignment.side,
					corridor.usableLeft,
					corridor.usableRight,
					context.profile,
				) )
				: context.self.lateralError;
			this.bypassCorridorRisk = Math.min( assignment.leftRisk ?? 1, assignment.rightRisk ?? 1 );
		} else if ( this.state === BOT_TACTICAL_STATES.BYPASS_OBSTACLE && this.bypassSide !== 0 ) {
			this.targetOffset = bypassTargetOffset(
				context.self,
				obstacle,
				/** @type {-1|1} */ ( this.bypassSide ),
				corridor.usableLeft,
				corridor.usableRight,
				context.profile,
			);
		} else {
			this.state = BOT_TACTICAL_STATES.QUEUE_FOR_BYPASS;
			this.targetOffset = context.self.lateralError;
		}

		const radiusSelf = context.self.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
		const radiusTarget = obstacle.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
		const lateralClear = Math.abs( context.self.lateralError - obstacle.lateralError )
			>= radiusSelf + radiusTarget + params.confirmClearance - 0.02;
		const behind = gap <= - BYPASS_COMPLETE_REAR_GAP;
		if ( behind && lateralClear ) this._bypassClearTicks ++;
		else this._bypassClearTicks = 0;

		if ( this._bypassClearTicks >= BYPASS_COMPLETE_HOLD_TICKS ) {
			this.completedBypassTargetId = obstacle.id;
			this.state = BOT_TACTICAL_STATES.RETURN_TO_LINE;
			this._clearBypassMeta();
			this.targetVehicleId = null;
			this.passSide = 0;
			return null;
		}

		const speedPlan = computeBypassSpeedPlan( {
			self: context.self,
			obstacle,
			targetOffset: this.targetOffset,
			gap,
			profile: context.profile,
		} );
		this._applyBypassDiagnostics( speedPlan, assignment );

		if (
			assignment?.corridorClass === CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT
			&& assignment.peerContactTargetId != null
		) {
			this._peerContactTicks ++;
			this._syncContactIntent(
				assignment.peerContactTargetId,
				{
					...context.profile,
					contactBudgetTicks: params.peerBudgetTicks,
				},
				CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT,
			);
			this.contactBudgetRemaining = Math.max(
				0,
				params.peerBudgetTicks - this._peerContactTicks,
			);
			const speedLoss = this._peerContactStartSpeed == null
				? 0
				: Math.max( 0, this._peerContactStartSpeed - context.self.speed );
			if ( this._peerContactStartSpeed == null ) {
				this._peerContactStartSpeed = context.self.speed;
			}
			if (
				this._peerContactTicks > params.peerBudgetTicks
				|| ( context.self.headingDot ?? 1 ) < CONTACT_ABORT_HEADING_DOT
				|| speedLoss > CONTACT_ABORT_SPEED_LOSS
			) {
				this._clearContactIntent();
				this._peerContactTicks = 0;
				this._peerContactStartSpeed = null;
			}
		} else {
			this._peerContactTicks = 0;
			this._peerContactStartSpeed = null;
			if ( this.contactIntent && this.contactTargetId === this.peerContactTargetId ) {
				this._clearContactIntent();
			}
		}

		const selected = candidateAtOffset( plan.candidates, this.targetOffset );
		const speedLimit = this._resolveBypassSpeedLimit(
			context,
			assignment,
			obstacle,
			gap,
			speedPlan,
		);
		return this._result(
			speedLimit,
			plan,
			{ vehicle: obstacle, gap },
			selected,
			corridor.corridorRiskLeft,
			corridor.corridorRiskRight,
		);
	}

	_isRecovering( vehicle ) {
		return Boolean(
			vehicle.recoveryState
			&& vehicle.recoveryState !== 'NORMAL'
			&& vehicle.recoveryState !== 'COOLDOWN',
		);
	}

	_beginContactBudget( targetId, profile, candidateClass ) {
		this._syncContactIntent( targetId, profile, candidateClass );
	}

	_syncContactIntent( targetId, profile, candidateClass ) {
		this.candidateClass = candidateClass ?? CONTACT_CANDIDATE_CLASSES.SAFE;
		this.contactIntent = candidateClass === CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT;
		this.contactTargetId = this.contactIntent ? targetId : null;
		if ( profile.controlledPressureEnabled === true && this.contactIntent ) {
			if (
				this.pressurePhase === PRESSURE_PHASES.NONE
				|| this.pressureTargetId !== targetId
			) {
				this.pressurePhase = PRESSURE_PHASES.APPROACH;
				this.pressureTargetId = targetId;
				this.pressureAbortReason = null;
			}
			if ( this.pressurePhase === PRESSURE_PHASES.CLEAR ) {
				this.contactIntent = false;
				this.contactTargetId = null;
			}
		} else if ( this.pressurePhase !== PRESSURE_PHASES.CLEAR ) {
			this._endPressure();
		}
		if ( this.contactIntent ) {
			const spent = this._pairContactTicks.get( targetId ) ?? 0;
			this.contactBudgetRemaining = Math.max( 0, ( profile.contactBudgetTicks ?? 0 ) - spent );
		} else {
			this.contactBudgetRemaining = 0;
		}
	}

	_clearContactIntent( options = {} ) {
		this.contactIntent = false;
		this.contactTargetId = null;
		this.contactBudgetRemaining = 0;
		this.candidateClass = CONTACT_CANDIDATE_CLASSES.SAFE;
		this.relativeClosingSpeed = 0;
		this._contactSpeedBaseline = null;
		if ( ! options.preservePressure ) this._endPressure( options.abortReason ?? null );
	}

	_endPressure( abortReason = null ) {
		this.pressurePhase = PRESSURE_PHASES.NONE;
		this.pressureTargetId = null;
		if ( abortReason ) this.pressureAbortReason = abortReason;
	}

	_passCandidates( plan, self, target, profile, options ) {
		const style = options.style;
		const sidePreference = profile.trafficStyleEnabled && style.preferredSide !== 0
			? style.preferredSide
			: ( ( this.tieBreaker & 1 ) === 0 ? - 1 : 1 );
		const classified = plan.candidates.map( ( candidate ) => {
			const candidateClass = classifyPassCandidate( {
				candidate,
				self,
				target,
				profile,
				trackHalfWidth: options.usableHalfWidth,
				attackTargetId: options.attackTargetId,
				defendingOverlap: options.defendingOverlap,
				contactBudgetRemaining: Math.max(
					0,
					( profile.contactBudgetTicks ?? 0 )
						- ( this._pairContactTicks.get( target.id ) ?? 0 ),
				),
				pairOnCooldown: ( this._pairCooldown.get( target.id ) ?? 0 ) > 0,
			} );
			const passTime = estimatePassTimeSeconds( {
				self,
				target,
				candidate,
				laneChangeSeconds: profile.laneChangeSeconds,
			} );
			return { ...candidate, candidateClass, passTime };
		} );

		const safe = classified.filter( ( candidate ) => (
			candidate.candidateClass === CONTACT_CANDIDATE_CLASSES.SAFE
			&& candidate.edgeClearance > 0.05
			&& ( ! profile.requireCorridorClear || ! candidate.corridorBlocked )
			&& candidate.collisionRisk <= profile.passRiskLimit
			&& Math.abs( candidate.offset - target.lateralError )
				>= lateralSafetyDistance( self, target, profile )
		) );
		const controlled = classified.filter( ( candidate ) => (
			candidate.candidateClass === CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT
		) );

		const bufferedSafe = safe.filter( ( candidate ) => (
			candidate.edgeClearance >= PASS_EDGE_CONTROL_BUFFER
		) );
		const safePool = bufferedSafe.length > 0 ? bufferedSafe : safe;
		safePool.sort( ( a, b ) => (
			Math.abs( b.offset - target.lateralError ) - Math.abs( a.offset - target.lateralError )
			|| a.collisionRisk - b.collisionRisk
			|| b.minimumDistance - a.minimumDistance
			|| b.edgeClearance - a.edgeClearance
			|| a.passTime - b.passTime
			|| Math.sign( b.curvature ) * b.offset - Math.sign( a.curvature ) * a.offset
			|| Math.abs( a.offset - self.lateralError ) - Math.abs( b.offset - self.lateralError )
			|| sidePreference * ( a.offset - b.offset )
		) );
		controlled.sort( ( a, b ) => (
			a.passTime - b.passTime
			|| a.collisionRisk - b.collisionRisk
			|| Math.abs( a.offset - self.lateralError ) - Math.abs( b.offset - self.lateralError )
			|| sidePreference * ( a.offset - b.offset )
		) );

		if ( Number.isFinite( options.committedOffset ) ) {
			const committed = classified.reduce( ( best, candidate ) => (
				Math.abs( candidate.offset - options.committedOffset )
					< Math.abs( best.offset - options.committedOffset )
					? candidate
					: best
			), classified[ 0 ] );
			if ( safe.includes( committed ) ) return [ committed ];
			if (
				options.allowControlledFallback === true
				&& profile.allowControlledContact
				&& controlled.includes( committed )
			) return [ committed ];
		}
		if ( safePool.length > 0 ) return safePool;
		if (
			options.allowControlledFallback === true
			&& controlled.length > 0
			&& profile.allowControlledContact
		) return controlled;
		return [];
	}

	_selectPassLane( plan, self, target, profile, options ) {
		const classified = this._passCandidates( plan, self, target, profile, {
			...options,
			attackTargetId: this.targetVehicleId,
			defendingOverlap: false,
			committedOffset: this.committedPassOffset,
			allowControlledFallback: this.candidateClass === CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT,
		} );
		const pressureCandidates = profile.controlledPressureEnabled === true
			&& this.pressureTargetId === target.id
			&& (
				this.pressurePhase === PRESSURE_PHASES.APPROACH
				|| this.pressurePhase === PRESSURE_PHASES.CONTACT
			)
			? classified.filter( ( candidate ) => (
				candidate.candidateClass === CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT
			) )
			: [];
		const pool = pressureCandidates.length > 0 ? pressureCandidates : classified;
		const matching = pool.filter( ( candidate ) => (
			( candidate.offset - target.lateralError ) * this.passSide >= 0
		) );
		return matching[ 0 ] ?? pool[ 0 ] ?? candidateAtOffset( plan.candidates, this.targetOffset );
	}

	_continuePass( context, plan, ahead, corridor ) {
		if (
			this.state !== BOT_TACTICAL_STATES.PREPARE_OVERTAKE
			&& this.state !== BOT_TACTICAL_STATES.OVERTAKE_LEFT
			&& this.state !== BOT_TACTICAL_STATES.OVERTAKE_RIGHT
		) return null;

		const target = context.vehicles.find( ( vehicle ) => vehicle.id === this.targetVehicleId );
		if ( ! target || ! target.isActive || this._isRecovering( target ) ) {
			this._abortPass( context.profile, false, PRESSURE_ABORT_REASONS.TARGET_RECOVERY );
			return null;
		}
		let selected = this._selectPassLane(
			plan,
			context.self,
			target,
			context.profile,
			corridor,
		);
		if ( ! Number.isFinite( this.committedPassOffset ) ) {
			this.committedPassOffset = selected.offset;
		}
		this.targetOffset = this.committedPassOffset;
		this.passCorridorCommitted = true;
		this.candidateClass = selected.candidateClass ?? CONTACT_CANDIDATE_CLASSES.SAFE;
		this._syncContactIntent( target.id, context.profile, this.candidateClass );
		this.relativeClosingSpeed = relativeClosingSpeed( context.self, target );
		const targetDelta = signedTrackDelta(
			context.self.trackS,
			target.trackS,
			context.track.length,
			context.track.closed,
		);
		const overlapDistance = ( context.self.length + target.length ) * 0.5;
		const isOverlapping = Math.abs( targetDelta ) <= overlapDistance;

		const radiusSelf = context.self.collisionRadius ?? 0.5;
		const radiusTarget = target.collisionRadius ?? 0.5;
		const planarDist = Math.hypot(
			context.self.position.x - target.position.x,
			context.self.position.z - target.position.z,
		);
		const physicallyTouching = planarDist <= radiusSelf + radiusTarget + 0.05;
		const budgetOnlyPhysical = context.profile.budgetOnlyDuringPhysicalContact === true;

		if ( this.contactIntent && this.candidateClass === CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT ) {
			if ( ! budgetOnlyPhysical || physicallyTouching ) {
				this.contactBudgetRemaining = Math.max( 0, this.contactBudgetRemaining - 1 );
				this._pairContactTicks.set(
					target.id,
					( this._pairContactTicks.get( target.id ) ?? 0 ) + 1,
				);
			}
			if ( physicallyTouching && this._contactSpeedBaseline === null ) {
				this._contactSpeedBaseline = context.self.speed;
			}
			if (
				physicallyTouching
				&& context.profile.controlledPressureEnabled === true
				&& this.pressurePhase !== PRESSURE_PHASES.CLEAR
			) {
				this.pressurePhase = PRESSURE_PHASES.CONTACT;
			}
			const speedLoss = this._contactSpeedBaseline === null
				? 0
				: this._contactSpeedBaseline - context.self.speed;
			const headingFail = ( context.self.headingDot ?? 1 ) < CONTACT_ABORT_HEADING_DOT
				|| ( target.headingDot ?? 1 ) < CONTACT_ABORT_HEADING_DOT;
			const edgePush = selected.edgeClearance < ( context.profile.minEdgeClearanceForContact ?? 0.4 );
			const abortReason = headingFail
				? PRESSURE_ABORT_REASONS.HEADING_LOSS
				: speedLoss > CONTACT_ABORT_SPEED_LOSS
					? PRESSURE_ABORT_REASONS.SPEED_LOSS
					: edgePush
						? PRESSURE_ABORT_REASONS.EDGE_RISK
						: physicallyTouching && this.contactBudgetRemaining <= 0
							? PRESSURE_ABORT_REASONS.BUDGET_EXHAUSTED
							: null;
			if ( abortReason ) {
				this._abortPass( context.profile, true, abortReason );
				return null;
			}
		} else if ( this.candidateClass !== CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT ) {
			this.contactIntent = false;
		}
		if (
			context.profile.controlledPressureEnabled === true
			&& this.pressureTargetId === target.id
			&& targetDelta <= - Math.min( 0.2, overlapDistance * 0.1 )
		) {
			this.pressurePhase = PRESSURE_PHASES.CLEAR;
			this.contactIntent = false;
			this.contactTargetId = null;
			this.contactBudgetRemaining = 0;
		}

		const allowSideSwitch = (
			context.profile.allowPreOverlapSideSwitch
			|| context.profile.id === 'easy'
			|| context.profile.id === 'medium'
		)
			&& ! isOverlapping
			&& this.passSideSwitches === 0
			&& targetDelta > safeFollowingGap( context.profile );
		if ( allowSideSwitch ) {
			const alternatives = this._passCandidates(
				plan,
				context.self,
				target,
				context.profile,
				{
					...corridor,
					attackTargetId: this.targetVehicleId,
					defendingOverlap: false,
				},
			).filter( ( candidate ) => (
				Math.sign( candidate.offset - target.lateralError ) === - this.passSide
			) );
			const alternative = alternatives[ 0 ];
			const currentTime = selected.passTime ?? estimatePassTimeSeconds( {
				self: context.self,
				target,
				candidate: selected,
				laneChangeSeconds: context.profile.laneChangeSeconds,
			} );
			const minGain = context.profile.sideSwitchMinTimeGain ?? 0;
			if (
				alternative
				&& (
					minGain <= 0
						? ( selected.corridorBlocked || selected.collisionRisk > context.profile.passRiskLimit )
						: ( currentTime - alternative.passTime ) >= minGain
				)
			) {
				this.passSide *= - 1;
				this.passSideSwitches = 1;
				this.targetOffset = alternative.offset;
				this.committedPassOffset = alternative.offset;
				this.prepareTicks = Math.max( 0, context.profile.overtakePrepareTicks - 1 );
				this.state = BOT_TACTICAL_STATES.PREPARE_OVERTAKE;
				selected = alternative;
				this._beginContactBudget( target.id, context.profile, alternative.candidateClass );
			}
		}
		if ( targetDelta <= - context.profile.passClearance ) this.passConfirmTicks ++;
		else this.passConfirmTicks = 0;
		if ( this.passConfirmTicks >= context.profile.passConfirmTicks ) {
			const pressureCompleted = context.profile.controlledPressureEnabled === true
				&& this.pressureTargetId === target.id;
			this.completedPassTargetId = target.id;
			this.state = BOT_TACTICAL_STATES.RETURN_TO_LINE;
			this.targetVehicleId = null;
			this.passSide = 0;
			this.passTicks = 0;
			this.committedPassOffset = null;
			this.passCorridorCommitted = false;
			this.pressureFallbackReason = null;
			this.commitmentTicks = MAX_AVOID_COMMITMENT_TICKS;
			this._pairCooldown.set(
				target.id,
				context.profile.contactPairCooldownTicks ?? 0,
			);
			this._clearContactIntent( { preservePressure: pressureCompleted } );
			if ( pressureCompleted ) {
				this.pressurePhase = PRESSURE_PHASES.CLEAR;
				this.pressureTargetId = target.id;
			}
			return this._result(
				Infinity,
				plan,
				ahead,
				selected,
				corridor.corridorRiskLeft,
				corridor.corridorRiskRight,
			);
		}

		this.passTicks ++;
		if ( targetDelta < this.passBestDelta - 0.04 ) {
			this.passBestDelta = targetDelta;
			this.passStallTicks = 0;
		} else {
			this.passStallTicks ++;
		}
		const stallLimit = Math.round(
			context.profile.laneChangeSeconds * 60 * ( corridor.patienceMul ?? 1 ),
		) + 90;
		const passMax = context.profile.passMaxTicks
			?? ( context.profile.id === 'medium' ? 180 : 720 );
		const stallTimeoutEnabled = context.profile.holdCommittedPassOnStall !== true
			|| ! this.passCorridorCommitted;
		const passTimedOut = (
			( stallTimeoutEnabled && this.passStallTicks > stallLimit && ! isOverlapping )
			|| this.passTicks > passMax
		) && targetDelta > - context.profile.passClearance;
		const targetEscaped = targetDelta > context.profile.attackDistance * 1.75;
		const abortRiskLimit = (
			this.candidateClass === CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT
			&& context.profile.contactAbortUsesContactRiskLimit
		)
			? ( context.profile.contactRiskLimit ?? IMMINENT_COLLISION_RISK )
			: IMMINENT_COLLISION_RISK;
		if ( passTimedOut || targetEscaped || selected.collisionRisk > abortRiskLimit ) {
			const reason = passTimedOut
				? PRESSURE_ABORT_REASONS.TIMEOUT
				: targetEscaped
					? PRESSURE_ABORT_REASONS.TARGET_ESCAPED
					: PRESSURE_ABORT_REASONS.COLLISION_RISK;
			this._abortPass( context.profile, true, reason );
			return null;
		}

		if ( this.state === BOT_TACTICAL_STATES.PREPARE_OVERTAKE ) {
			if ( this.prepareTicks > 0 ) this.prepareTicks --;
			if ( this.prepareTicks <= 0 ) {
				this.state = this.passSide < 0
					? BOT_TACTICAL_STATES.OVERTAKE_LEFT
					: BOT_TACTICAL_STATES.OVERTAKE_RIGHT;
			}
		}
		const activeAhead = { vehicle: target, gap: Math.max( 0, targetDelta ) };
		return this._result(
			this._passSpeedLimit(
				context.self,
				activeAhead,
				context.profile,
				this.candidateClass,
			),
			plan,
			ahead,
			selected,
			corridor.corridorRiskLeft,
			corridor.corridorRiskRight,
		);
	}

	_abortPass( profile, holdCorridor, abortReason = null ) {
		this.abortedPassTargetId = this.targetVehicleId;
		if ( this.targetVehicleId !== null ) {
			this._pairCooldown.set(
				this.targetVehicleId,
				profile?.contactPairCooldownTicks ?? 45,
			);
		}
		if ( holdCorridor && profile?.holdCorridorAfterAbort ) {
			this._holdOffsetAfterAbort = this.targetOffset;
			this._holdAbortTicks = 0;
		}
		this.state = BOT_TACTICAL_STATES.RACE;
		this.targetVehicleId = null;
		this.passSide = 0;
		this.prepareTicks = 0;
		this.passTicks = 0;
		this.passBestDelta = Infinity;
		this.passStallTicks = 0;
		this.passSideSwitches = 0;
		this.passConfirmTicks = 0;
		this.commitmentTicks = 0;
		this.committedPassOffset = null;
		this.passCorridorCommitted = false;
		this.pressureFallbackReason = null;
		this.noSafeCorridorTicks = 0;
		this.noSafeCorridorTargetId = null;
		this.passCooldownTicks = 45;
		this._clearContactIntent( { abortReason } );
	}

	_passSpeedLimit( self, ahead, profile, candidateClass ) {
		if (
			profile.controlledPressureEnabled === true
			&& this.pressurePhase === PRESSURE_PHASES.CLEAR
		) return Infinity;
		const lateralDistance = Math.abs( self.lateralError - ahead.vehicle.lateralError );
		const separated = lateralDistance >= lateralSafetyDistance( self, ahead.vehicle, profile );
		if ( separated || ahead.gap >= safeFollowingGap( profile ) ) return Infinity;
		if (
			candidateClass === CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT
			&& profile.contactSpeedAdvantageCap > 0
		) {
			return ahead.vehicle.speed + profile.contactSpeedAdvantageCap;
		}
		return Math.max( ahead.vehicle.speed, followingSpeedLimit( self, ahead, profile ) );
	}

	_startDefense( context, plan, ahead, behind, corridor ) {
		if ( ! behind || this.defenseCooldownTicks > 0 || this.defenseUsedTargetId === behind.vehicle.id ) {
			return null;
		}
		if ( ahead && ahead.gap <= safeFollowingGap( context.profile ) ) return null;
		const defenseDistance = 5 + 5 * context.profile.defenseAggression;
		const minimumClosingSpeed = 1.4 - 1.2 * context.profile.defenseAggression;
		const closingSpeed = behind.vehicle.speed - context.self.speed;
		const lateralIntent = behind.vehicle.lateralError - context.self.lateralError;
		if (
			behind.gap > defenseDistance
			|| behind.gap <= 3
			|| closingSpeed <= minimumClosingSpeed
			|| Math.abs( lateralIntent ) <= 0.35
		) return null;

		const desiredOffset = behind.vehicle.lateralError * context.profile.defenseAggression;
		const selected = plan.candidates.filter( ( candidate ) => (
			candidate.collisionRisk <= context.profile.passRiskLimit
		) ).sort( ( a, b ) => (
			Math.abs( a.offset - desiredOffset ) - Math.abs( b.offset - desiredOffset )
			|| a.collisionRisk - b.collisionRisk
		) )[ 0 ];
		if ( ! selected ) return null;
		this.state = BOT_TACTICAL_STATES.DEFEND;
		this.defenseTargetId = behind.vehicle.id;
		this.defenseUsedTargetId = behind.vehicle.id;
		this.defenseTicks = 0;
		this.targetOffset = selected.offset;
		this._clearContactIntent();
		return this._result(
			Infinity,
			plan,
			ahead,
			selected,
			corridor.corridorRiskLeft,
			corridor.corridorRiskRight,
		);
	}

	_continueDefense( context, plan, ahead, corridor ) {
		if ( this.state !== BOT_TACTICAL_STATES.DEFEND || this.defenseTargetId === null ) return null;
		const target = context.vehicles.find( ( vehicle ) => vehicle.id === this.defenseTargetId );
		if ( ! target || ! target.isActive ) {
			this._releaseDefense( context.profile );
			return null;
		}
		const targetDelta = signedTrackDelta(
			context.self.trackS,
			target.trackS,
			context.track.length,
			context.track.closed,
		);
		const behindGap = - targetDelta;
		this.defenseTicks ++;
		const overlap = Math.abs( targetDelta ) <= DEFENSE_OVERLAP_DISTANCE;
		const maximumDefenseTicks = 30 + Math.round( 30 * context.profile.defenseAggression );
		if ( targetDelta > DEFENSE_OVERLAP_DISTANCE || behindGap > DEFENSE_RELEASE_DISTANCE ) {
			this._releaseDefense( context.profile );
			return null;
		}
		if ( ! overlap && this.defenseTicks >= maximumDefenseTicks ) {
			this._releaseDefense( context.profile );
			return null;
		}
		// One committed move only — never a second defensive weave during overlap.
		const selected = candidateAtOffset( plan.candidates, this.targetOffset );
		return this._result(
			Infinity,
			plan,
			ahead,
			selected,
			corridor.corridorRiskLeft,
			corridor.corridorRiskRight,
		);
	}

	_releaseDefense( profile ) {
		this.state = BOT_TACTICAL_STATES.RETURN_TO_LINE;
		this.defenseTargetId = null;
		this.defenseCooldownTicks = profile.defenseCooldownTicks;
		this.defenseUsedTargetId = null;
		this.defenseTicks = 0;
	}

	cancelForRecovery( profile ) {
		if (
			this.state === BOT_TACTICAL_STATES.PREPARE_OVERTAKE
			|| this.state === BOT_TACTICAL_STATES.OVERTAKE_LEFT
			|| this.state === BOT_TACTICAL_STATES.OVERTAKE_RIGHT
		) {
			this.abortedPassTargetId = this.targetVehicleId;
		}
		if (
			this.state === BOT_TACTICAL_STATES.BYPASS_OBSTACLE
			|| this.state === BOT_TACTICAL_STATES.QUEUE_FOR_BYPASS
		) {
			this.abortedBypassTargetId = this.obstacleTargetId;
		}
		this.state = BOT_TACTICAL_STATES.RACE;
		this.targetOffset = 0;
		this.targetVehicleId = null;
		this.passSide = 0;
		this.prepareTicks = 0;
		this.passTicks = 0;
		this.passBestDelta = Infinity;
		this.passStallTicks = 0;
		this.passSideSwitches = 0;
		this.passConfirmTicks = 0;
		this.committedPassOffset = null;
		this.passCorridorCommitted = false;
		this.pressureFallbackReason = null;
		this.noSafeCorridorTicks = 0;
		this.noSafeCorridorTargetId = null;
		this.passCooldownTicks = Math.max( this.passCooldownTicks, 90 );
		if ( this.defenseTargetId !== null ) {
			this.defenseCooldownTicks = profile.defenseCooldownTicks;
		}
		this.defenseTargetId = null;
		this.defenseTicks = 0;
		this._holdOffsetAfterAbort = null;
		this._clearContactIntent( { abortReason: PRESSURE_ABORT_REASONS.SELF_RECOVERY } );
		this._clearBypassMeta();
	}

	_result( speedLimit, plan, ahead, selected, corridorRiskLeft, corridorRiskRight ) {
		return {
			state: this.state,
			targetOffset: this.targetOffset,
			speedLimit,
			collisionRisk: selected.collisionRisk,
			opponentId: ahead?.vehicle.id ?? this.obstacleTargetId,
			opponentGap: ahead?.gap ?? this.obstacleGap,
			passTargetId: this.targetVehicleId,
			passSide: this.passSide < 0 ? 'left' : this.passSide > 0 ? 'right' : null,
			passConfirmTicks: this.passConfirmTicks,
			passPhase: this.state,
			passStallTicks: this.passStallTicks,
			committedPassOffset: this.committedPassOffset,
			passCorridorCommitted: this.passCorridorCommitted,
			pressureFallbackReason: this.pressureFallbackReason,
			contactIntent: this.contactIntent,
			contactTargetId: this.contactTargetId,
			contactBudgetRemaining: this.contactBudgetRemaining,
			relativeClosingSpeed: this.relativeClosingSpeed,
			candidateClass: selected.candidateClass ?? this.candidateClass,
			pressurePhase: this.pressurePhase,
			pressureTargetId: this.pressureTargetId,
			pressureAbortReason: this.pressureAbortReason,
			corridorRiskLeft,
			corridorRiskRight,
			completedPassTargetId: this.completedPassTargetId,
			abortedPassTargetId: this.abortedPassTargetId,
			obstacleTargetId: this.obstacleTargetId,
			obstacleGap: this.obstacleGap,
			obstacleStationaryTicks: this.obstacleStationaryTicks,
			bypassSide: this.bypassSide < 0 ? 'left' : this.bypassSide > 0 ? 'right' : null,
			bypassQueueRank: this.bypassQueueRank,
			bypassCorridorRisk: this.bypassCorridorRisk,
			bypassLaneLeaderId: this.bypassLaneLeaderId,
			bypassCorridorClass: this.bypassCorridorClass,
			bypassTargetClearance: this.bypassTargetClearance,
			lateralClearanceRemaining: this.lateralClearanceRemaining,
			timeToLateralClear: this.timeToLateralClear,
			timeToImpact: this.timeToImpact,
			bypassSpeedLimit: this.bypassSpeedLimit,
			brakeReason: this.brakeReason,
			peerContactTargetId: this.peerContactTargetId,
			trafficBlockReason: this.trafficBlockReason,
			recoverySuppressedByTraffic: this.recoverySuppressedByTraffic,
			completedBypassTargetId: this.completedBypassTargetId,
			abortedBypassTargetId: this.abortedBypassTargetId,
			selectedTrajectory: selected,
			candidates: plan.candidates,
		};
	}

	reset() {
		this.state = BOT_TACTICAL_STATES.RACE;
		this.targetOffset = 0;
		this.commitmentTicks = 0;
		this.prepareTicks = 0;
		this.passTicks = 0;
		this.passCooldownTicks = 0;
		this.passBestDelta = Infinity;
		this.passStallTicks = 0;
		this.passSideSwitches = 0;
		this.passConfirmTicks = 0;
		this.committedPassOffset = null;
		this.passCorridorCommitted = false;
		this.noSafeCorridorTicks = 0;
		this.noSafeCorridorTargetId = null;
		this.pressureFallbackReason = null;
		this.targetVehicleId = null;
		this.passSide = 0;
		this.defenseTargetId = null;
		this.defenseUsedTargetId = null;
		this.defenseCooldownTicks = 0;
		this.defenseTicks = 0;
		this.completedPassTargetId = null;
		this.abortedPassTargetId = null;
		this.pressurePhase = PRESSURE_PHASES.NONE;
		this.pressureTargetId = null;
		this.pressureAbortReason = null;
		this._pairCooldown.clear();
		this._pairContactTicks.clear();
		this._holdOffsetAfterAbort = null;
		this._holdAbortTicks = 0;
		this._clearContactIntent();
		this._clearBypassMeta();
		this.completedBypassTargetId = null;
		this.abortedBypassTargetId = null;
		this.recoverySuppressedByTraffic = false;
	}

}
