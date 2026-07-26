import { BOT_RECOVERY_STATES, BOT_TACTICAL_STATES, SAFE_BOT_INPUT } from './config/BotConstants.js';
import { deriveTrafficStyleIndex } from './config/BotConfig.js';
import { resolveBotProfile } from './config/BotExperiments.js';
import { LongitudinalController } from './control/LongitudinalController.js';
import { calculatePathLookAhead, PathFollower } from './control/PathFollower.js';
import { RacingLinePlanner, RACING_LINE_PHASES } from './control/RacingLinePlanner.js';
import { planTargetSpeed, SPEED_LIMIT_SOURCES } from './control/SpeedPlanner.js';
import { stabilizeBotInput } from './control/StabilityController.js';
import { BotRecoveryController } from './recovery/BotRecoveryController.js';
import { TacticalController } from './tactics/TacticalController.js';
import { hasProvisionalSlowBlock } from './tactics/TrafficBlockContext.js';
import { SeededRandom } from '../core/SeededRandom.js';
import { sanitizeBotInput } from './BotInput.js';

function clamp( value, min, max ) {
	return Math.max( min, Math.min( max, value ) );
}

export class BotSystem {

	/**
	 * @param {{
	 *   botId: number,
	 *   seed: number,
	 *   difficulty: string,
	 *   experiment?: string,
	 *   track: import('./track/TrackNavigationModel.js').TrackNavigationModel,
	 * }} options
	 */
	constructor( options ) {
		this.botId = options.botId;
		this.track = options.track;
		this.seed = options.seed | 0;
		this.experimentId = options.experiment ?? 'control';
		this.profile = resolveBotProfile( options.difficulty, this.experimentId, { testMode: true } );
		this.rng = new SeededRandom( this.seed );
		this.pathFollower = new PathFollower();
		this.racingLinePlanner = new RacingLinePlanner();
		this.longitudinal = new LongitudinalController();
		const styleIndex = deriveTrafficStyleIndex( this.seed, this.botId );
		this.tactical = new TacticalController( {
			tieBreaker: this.seed ^ this.botId,
			styleIndex,
		} );
		this.recovery = new BotRecoveryController( { botId: this.botId } );
		this.observationBuffer = [];
		this.noiseTarget = 0;
		this.noiseValue = 0;
		this.pathOffset = 0;
		this.state = this._createState();
	}

	/** @returns {any} */
	_createState() {
		return {
			botId: this.botId,
			experimentId: this.profile.experimentId ?? this.experimentId,
			tacticalState: BOT_TACTICAL_STATES.RACE,
			recoveryState: BOT_RECOVERY_STATES.NORMAL,
			pathCursor: 0,
			lap: 0,
			progress: 0,
			trackS: 0,
			lateralError: 0,
			headingError: 0,
			headingDot: 1,
			targetSpeed: 0,
			currentSpeed: 0,
			targetOffset: 0,
			lookAhead: 0,
			collisionRisk: 0,
			opponentId: null,
			opponentGap: Infinity,
			passTargetId: null,
			passSide: null,
			passConfirmTicks: 0,
			passPhase: BOT_TACTICAL_STATES.RACE,
			passStallTicks: 0,
			contactIntent: false,
			contactTargetId: null,
			contactBudgetRemaining: 0,
			relativeClosingSpeed: 0,
			candidateClass: 'SAFE',
			recoveryStateTicks: 0,
			recoveryTotalTicks: 0,
			recoveryAttempt: 0,
			laneChangeSeconds: this.profile.laneChangeSeconds,
			corridorRiskLeft: 1,
			corridorRiskRight: 1,
			completedPassTargetId: null,
			abortedPassTargetId: null,
			obstacleTargetId: null,
			obstacleGap: Infinity,
			obstacleStationaryTicks: 0,
			bypassSide: null,
			bypassQueueRank: 0,
			bypassCorridorRisk: 1,
			bypassLaneLeaderId: null,
			bypassCorridorClass: 'SAFE',
			bypassTargetClearance: 0,
			lateralClearanceRemaining: 0,
			timeToLateralClear: 0,
			timeToImpact: Infinity,
			bypassSpeedLimit: Infinity,
			brakeReason: null,
			peerContactTargetId: null,
			trafficBlockReason: null,
			recoverySuppressedByTraffic: false,
			completedBypassTargetId: null,
			abortedBypassTargetId: null,
			longitudinalMode: 'DRIVE',
			coastReason: 'NONE',
			coastTicks: 0,
			limitingDistance: 0,
			limitingSpeed: 0,
			speedLimitSource: 'NONE',
			requiredDeceleration: 0,
			coastDistance: 0,
			rawThrottleDemand: 0,
			lastInput: { ...SAFE_BOT_INPUT, brake: 0 },
			stuckTimerTicks: 0,
			wrongWayTimerTicks: 0,
			randomState: this.rng.getState(),
			racingLinePhase: RACING_LINE_PHASES.NONE,
			plannedRacingOffset: 0,
			cornerId: null,
			cornerPhase: RACING_LINE_PHASES.NONE,
			cornerApexIndex: null,
			offsetTrackingError: 0,
			committedPassOffset: null,
			passCorridorCommitted: false,
			pressureFallbackReason: null,
			pressurePhase: 'NONE',
			pressureTargetId: null,
			pressureAbortReason: null,
			recoveryReason: null,
			selectedTrajectory: null,
			trajectoryCandidates: [],
			lookAheadPoint: null,
		};
	}

	/**
	 * @param {string} difficulty
	 * @param {string} [experiment]
	 */
	setDifficulty( difficulty, experiment = this.experimentId ) {
		this.experimentId = experiment;
		this.profile = resolveBotProfile( difficulty, experiment, { testMode: true } );
	}

	/**
	 * @param {{
	 *   tick: number,
	 *   fixedDeltaSeconds: number,
	 *   world: any,
	 *   progress: any,
	 *   outOfBounds?: boolean,
	 *   raceActive?: boolean,
	 *   bypassAssignment?: any,
	 * }} context
	 */
	update( context ) {
		this.observationBuffer.push( context.world );
		const maxHistory = 12;
		if ( this.observationBuffer.length > maxHistory ) this.observationBuffer.shift();
		const delay = Math.min( this.profile.reactionDelayTicks, this.observationBuffer.length - 1 );
		const observedWorld = this.observationBuffer[ this.observationBuffer.length - 1 - delay ];
		const observedSelf = observedWorld.vehicles.find( ( vehicle ) => vehicle.id === this.botId );
		const currentSelf = context.world.vehicles.find( ( vehicle ) => vehicle.id === this.botId );
		if ( ! observedSelf || ! currentSelf || ! context.progress?.projection ) {
			this.state.lastInput = { ...SAFE_BOT_INPUT };
			return this.state.lastInput;
		}

		const frequency = Math.max( 1, this.profile.controlNoiseFrequency | 0 );
		if ( context.tick % frequency === Math.abs( this.botId ) % frequency ) {
			this.noiseTarget = this.rng.nextRange( - 1, 1 ) * this.profile.controlNoiseAmplitude;
		}
		this.noiseValue += ( this.noiseTarget - this.noiseValue ) * 0.08;

		const freeSpeedPlan = planTargetSpeed( {
			track: this.track,
			s: observedSelf.trackS,
			speed: observedSelf.speed,
			profile: this.profile,
		} );
		const provisionalSlowBlock = hasProvisionalSlowBlock( {
			self: currentSelf,
			vehicles: context.world.vehicles,
			trackLength: this.track.length,
			closed: this.track.closed,
		} );
		const lookAhead = calculatePathLookAhead( observedSelf.speed, this.profile );
		const linePreviewS = observedSelf.trackS + lookAhead;
		const linePreview = this.track.sampleAtS( linePreviewS );
		const racingLinePlan = this.racingLinePlanner.plan( {
			track: this.track,
			s: linePreviewS,
			vehicleWidth: observedSelf.width ?? 1.15,
			profile: this.profile,
		} );
		const currentRacingLinePlan = this.racingLinePlanner.plan( {
			track: this.track,
			s: observedSelf.trackS,
			vehicleWidth: observedSelf.width ?? 1.15,
			profile: this.profile,
		} );
		const legacyRacingOffset = Math.abs( linePreview.curvature ) > 0.035
			? Math.sign( linePreview.curvature ) * this.profile.racingLineBias
			: 0;
		const currentLinePoint = this.track.sampleAtS( observedSelf.trackS );
		const currentLegacyRacingOffset = Math.abs( currentLinePoint.curvature ) > 0.035
			? Math.sign( currentLinePoint.curvature ) * this.profile.racingLineBias
			: 0;
		const plannedRacingOffset = this.profile.racingLineStrategy === 'apex'
			? racingLinePlan.offset
			: legacyRacingOffset;
		const currentRacingOffset = this.profile.racingLineStrategy === 'apex'
			? currentRacingLinePlan.offset
			: currentLegacyRacingOffset;
		const tactics = this.tactical.update( {
			track: this.track,
			self: observedSelf,
			vehicles: observedWorld.vehicles,
			profile: this.profile,
			desiredSpeed: freeSpeedPlan.targetSpeed,
			preferredOffset: plannedRacingOffset,
			bypassAssignment: context.bypassAssignment ?? null,
		} );
		const lineEligible = (
			tactics.state === BOT_TACTICAL_STATES.RACE
			|| tactics.state === BOT_TACTICAL_STATES.RETURN_TO_LINE
		);
		const pathPoint = this.track.sampleAtS( observedSelf.trackS );
		const usableHalfWidth = Math.max(
			0.5,
			Math.min( pathPoint.leftWidth, pathPoint.rightWidth )
				- this.profile.edgeSafetyMargin,
		);
		const bypassing = tactics.state === BOT_TACTICAL_STATES.BYPASS_OBSTACLE
			|| tactics.state === BOT_TACTICAL_STATES.QUEUE_FOR_BYPASS;
		const bypassLaneSeconds = this.profile.bypassLaneChangeSeconds
			?? this.profile.laneChangeSeconds;
		const laneSeconds = bypassing ? bypassLaneSeconds : this.profile.laneChangeSeconds;
		const laneChangeDelta = usableHalfWidth
			/ Math.max( 1, laneSeconds * ( bypassing ? 30 : 60 ) );
		const recovering = this.recovery.state !== BOT_RECOVERY_STATES.NORMAL;
		const desiredPathOffset = recovering && ! provisionalSlowBlock
			? 0
			: lineEligible
				? plannedRacingOffset
				: tactics.targetOffset;
		const maximumOffsetDelta = lineEligible
			? ( this.profile.racingLineOffsetRate ?? 5.1 ) * context.fixedDeltaSeconds
			: laneChangeDelta;
		this.pathOffset += clamp(
			desiredPathOffset - this.pathOffset,
			- maximumOffsetDelta,
			maximumOffsetDelta,
		);
		const minimumOffset = - pathPoint.leftWidth + this.profile.edgeSafetyMargin;
		const maximumOffset = pathPoint.rightWidth - this.profile.edgeSafetyMargin;
		const targetOffset = clamp(
			this.pathOffset + this.noiseValue,
			minimumOffset,
			maximumOffset,
		);
		const currentPathOffset = lineEligible ? currentRacingOffset : targetOffset;
		const follower = this.pathFollower.update( {
			track: this.track,
			vehicle: observedSelf,
			progress: {
				s: observedSelf.trackS,
				lateralError: observedSelf.lateralError,
				projection: null,
			},
			targetOffset,
			currentOffset: currentPathOffset,
			profile: this.profile,
			fixedDeltaSeconds: context.fixedDeltaSeconds,
			lookAhead,
		} );
		const trafficLimitActive = tactics.state === BOT_TACTICAL_STATES.BYPASS_OBSTACLE
			|| tactics.state === BOT_TACTICAL_STATES.QUEUE_FOR_BYPASS
			|| tactics.state === BOT_TACTICAL_STATES.FOLLOW
			|| tactics.state === BOT_TACTICAL_STATES.AVOID_COLLISION;
		const tacticalLimitDistance = Number.isFinite( tactics.obstacleGap )
			? tactics.obstacleGap
			: Number.isFinite( tactics.opponentGap )
				? tactics.opponentGap
				: undefined;
		const speedPlan = Number.isFinite( tactics.speedLimit )
			? planTargetSpeed( {
				track: this.track,
				s: observedSelf.trackS,
				speed: observedSelf.speed,
				profile: this.profile,
				tacticalSpeedLimit: tactics.speedLimit,
				tacticalLimitDistance,
				speedLimitSourceHint: trafficLimitActive
					? SPEED_LIMIT_SOURCES.TRAFFIC
					: SPEED_LIMIT_SOURCES.TACTICAL,
			} )
			: freeSpeedPlan;
		const recoveringAlready = this.recovery.state !== BOT_RECOVERY_STATES.NORMAL;
		const pressureActive = tactics.pressurePhase !== 'NONE';
		if ( recoveringAlready || pressureActive ) this.longitudinal.clearCoastMode();
		const angularSpeed = Math.abs( currentSelf.angularVelocity.y );
		const stabilityHint = stabilizeBotInput( {
			input: { throttle: 0, brake: 0, steer: 0 },
			velocity: currentSelf.velocity,
			forward: currentSelf.forward,
			lateral: pathPoint.lateral,
			headingError: follower.headingError,
			angularSpeed,
			profile: this.profile,
		} );
		const longitudinalProfile = recoveringAlready || pressureActive
			? {
				...this.profile,
				longitudinalCoastEnabled: false,
				throttleResponsePerSecond: Math.min(
					2.8,
					this.profile.throttleResponsePerSecond ?? 2.8,
				),
			}
			: bypassing
				? {
					...this.profile,
					longitudinalCoastEnabled: false,
					throttleResponsePerSecond: Math.min(
						2.8,
						this.profile.throttleResponsePerSecond ?? 2.8,
					),
				}
				: this.profile;
		const longitudinal = this.longitudinal.update( {
			currentSpeed: currentSelf.speed,
			targetSpeed: speedPlan.targetSpeed,
			profile: longitudinalProfile,
			fixedDeltaSeconds: context.fixedDeltaSeconds,
			speedPlan,
			forceCoast: stabilityHint.forceCoast === true,
			forceBrake: stabilityHint.forceBrake === true,
		} );
		const stable = stabilizeBotInput( {
			input: {
				throttle: longitudinal.throttle,
				brake: longitudinal.brake,
				steer: follower.steer,
			},
			velocity: currentSelf.velocity,
			forward: currentSelf.forward,
			lateral: pathPoint.lateral,
			headingError: follower.headingError,
			angularSpeed,
			profile: this.profile,
		} );
		const normalInput = sanitizeBotInput( {
			throttle: stable.throttle,
			brake: stable.brake,
			steer: stable.steer,
			handbrake: false,
			resetRequest: false,
		} );
		const recovery = this.recovery.update( {
			normalInput,
			normalSteer: follower.steer,
			speed: currentSelf.speed,
			progressDelta: context.progress.lastDeltaS,
			lateralError: context.progress.lateralError,
			trackWidth: Math.min( pathPoint.leftWidth, pathPoint.rightWidth ),
			headingDot: context.progress.headingDot,
			headingError: follower.headingError,
			yawRate: angularSpeed,
			wrongWayTicks: context.progress.wrongWayTicks,
			contacts: currentSelf.contacts,
			profile: this.profile,
			outOfBounds: context.outOfBounds,
			raceActive: context.raceActive,
			trackS: context.progress.s,
			worldPosition: currentSelf.position,
			suppressTrafficStall: (
				tactics.recoverySuppressedByTraffic === true
				&& (
					tactics.state === BOT_TACTICAL_STATES.BYPASS_OBSTACLE
					|| tactics.state === BOT_TACTICAL_STATES.QUEUE_FOR_BYPASS
				)
			) || provisionalSlowBlock,
		} );
		const bypassSnapshot = {
			obstacleTargetId: tactics.obstacleTargetId ?? null,
			obstacleGap: tactics.obstacleGap ?? Infinity,
			obstacleStationaryTicks: tactics.obstacleStationaryTicks ?? 0,
			bypassSide: tactics.bypassSide ?? null,
			bypassQueueRank: tactics.bypassQueueRank ?? 0,
			bypassCorridorRisk: tactics.bypassCorridorRisk ?? 1,
			bypassLaneLeaderId: tactics.bypassLaneLeaderId ?? null,
			bypassCorridorClass: tactics.bypassCorridorClass ?? 'SAFE',
			bypassTargetClearance: tactics.bypassTargetClearance ?? 0,
			lateralClearanceRemaining: tactics.lateralClearanceRemaining ?? 0,
			timeToLateralClear: tactics.timeToLateralClear ?? 0,
			timeToImpact: tactics.timeToImpact ?? Infinity,
			bypassSpeedLimit: tactics.bypassSpeedLimit ?? Infinity,
			brakeReason: tactics.brakeReason ?? null,
			peerContactTargetId: tactics.peerContactTargetId ?? null,
			trafficBlockReason: tactics.trafficBlockReason ?? null,
			recoverySuppressedByTraffic: tactics.recoverySuppressedByTraffic === true,
			completedBypassTargetId: tactics.completedBypassTargetId ?? null,
			abortedBypassTargetId: tactics.abortedBypassTargetId ?? null,
		};
		if ( recovery.state !== BOT_RECOVERY_STATES.NORMAL ) {
			this.tactical.cancelForRecovery( this.profile );
			this.longitudinal.clearCoastMode();
		}
		const input = sanitizeBotInput( recovery.input, { safeFallback: true } );

		this.state.experimentId = this.profile.experimentId ?? this.experimentId;
		this.state.tacticalState = recovery.state === BOT_RECOVERY_STATES.NORMAL
			? tactics.state
			: BOT_TACTICAL_STATES.RECOVERY;
		this.state.recoveryState = recovery.state;
		this.state.pathCursor = context.progress.cursor ?? 0;
		this.state.lap = context.progress.lap;
		this.state.progress = context.progress.progress;
		this.state.trackS = context.progress.s;
		this.state.lateralError = context.progress.lateralError;
		this.state.headingError = follower.headingError;
		this.state.headingDot = context.progress.headingDot;
		this.state.progressDelta = context.progress.lastDeltaS;
		this.state.recoveryRecoveredDistance = recovery.recoveredDistance ?? 0;
		this.state.targetSpeed = speedPlan.targetSpeed;
		this.state.currentSpeed = currentSelf.speed;
		this.state.targetOffset = targetOffset;
		this.state.lookAhead = follower.lookAhead;
		this.state.longitudinalMode = recovery.state === BOT_RECOVERY_STATES.NORMAL
			? ( longitudinal.mode ?? 'DRIVE' )
			: 'DRIVE';
		this.state.coastReason = recovery.state === BOT_RECOVERY_STATES.NORMAL
			? ( longitudinal.coastReason ?? 'NONE' )
			: 'NONE';
		this.state.coastTicks = recovery.state === BOT_RECOVERY_STATES.NORMAL
			? ( longitudinal.coastTicks ?? 0 )
			: 0;
		this.state.limitingDistance = speedPlan.limitingDistance ?? 0;
		this.state.limitingSpeed = speedPlan.limitingSpeed ?? speedPlan.targetSpeed;
		this.state.speedLimitSource = speedPlan.speedLimitSource ?? 'NONE';
		this.state.requiredDeceleration = speedPlan.requiredDeceleration ?? 0;
		this.state.coastDistance = speedPlan.coastDistance ?? 0;
		this.state.rawThrottleDemand = longitudinal.rawThrottleDemand ?? 0;
		this.state.collisionRisk = tactics.collisionRisk;
		this.state.opponentId = tactics.opponentId;
		this.state.opponentGap = tactics.opponentGap;
		this.state.passTargetId = tactics.passTargetId;
		this.state.passSide = tactics.passSide;
		this.state.passConfirmTicks = tactics.passConfirmTicks;
		this.state.passPhase = tactics.passPhase ?? tactics.state;
		this.state.passStallTicks = tactics.passStallTicks ?? 0;
		this.state.contactIntent = tactics.contactIntent ?? false;
		this.state.contactTargetId = tactics.contactTargetId ?? null;
		this.state.contactBudgetRemaining = tactics.contactBudgetRemaining ?? 0;
		this.state.relativeClosingSpeed = tactics.relativeClosingSpeed ?? 0;
		this.state.candidateClass = tactics.candidateClass ?? 'SAFE';
		this.state.recoveryStateTicks = recovery.stateTicks ?? this.recovery.stateTicks;
		this.state.recoveryTotalTicks = recovery.totalTicks ?? this.recovery.totalTicks;
		this.state.recoveryAttempt = recovery.attempt ?? this.recovery.attempts;
		this.state.laneChangeSeconds = bypassing
			? bypassLaneSeconds
			: this.profile.laneChangeSeconds;
		this.state.corridorRiskLeft = tactics.corridorRiskLeft;
		this.state.corridorRiskRight = tactics.corridorRiskRight;
		this.state.completedPassTargetId = tactics.completedPassTargetId;
		this.state.abortedPassTargetId = tactics.abortedPassTargetId;
		this.state.obstacleTargetId = bypassSnapshot.obstacleTargetId;
		this.state.obstacleGap = bypassSnapshot.obstacleGap;
		this.state.obstacleStationaryTicks = bypassSnapshot.obstacleStationaryTicks;
		this.state.bypassSide = bypassSnapshot.bypassSide;
		this.state.bypassQueueRank = bypassSnapshot.bypassQueueRank;
		this.state.bypassCorridorRisk = bypassSnapshot.bypassCorridorRisk;
		this.state.bypassLaneLeaderId = bypassSnapshot.bypassLaneLeaderId;
		this.state.bypassCorridorClass = bypassSnapshot.bypassCorridorClass;
		this.state.bypassTargetClearance = bypassSnapshot.bypassTargetClearance;
		this.state.lateralClearanceRemaining = bypassSnapshot.lateralClearanceRemaining;
		this.state.timeToLateralClear = bypassSnapshot.timeToLateralClear;
		this.state.timeToImpact = bypassSnapshot.timeToImpact;
		this.state.bypassSpeedLimit = bypassSnapshot.bypassSpeedLimit;
		this.state.brakeReason = bypassSnapshot.brakeReason;
		this.state.peerContactTargetId = bypassSnapshot.peerContactTargetId;
		this.state.trafficBlockReason = bypassSnapshot.trafficBlockReason;
		this.state.recoverySuppressedByTraffic = bypassSnapshot.recoverySuppressedByTraffic;
		this.state.completedBypassTargetId = bypassSnapshot.completedBypassTargetId;
		this.state.abortedBypassTargetId = bypassSnapshot.abortedBypassTargetId;
		this.state.trafficBlockRecovery = Boolean(
			recovery.started
			&& bypassSnapshot.recoverySuppressedByTraffic
			&& ( recovery.reason === 'NO_PROGRESS' || recovery.reason === 'COLLISION_STALL' ),
		);
		this.state.lastInput = input;
		this.state.stuckTimerTicks = this.recovery.detector.noProgressTicks;
		this.state.wrongWayTimerTicks = context.progress.wrongWayTicks;
		this.state.randomState = this.rng.getState();
		this.state.racingLinePhase = lineEligible && this.profile.racingLineStrategy === 'apex'
			? racingLinePlan.phase
			: RACING_LINE_PHASES.NONE;
		this.state.plannedRacingOffset = lineEligible ? plannedRacingOffset : 0;
		this.state.cornerId = lineEligible ? racingLinePlan.cornerId : null;
		this.state.cornerPhase = lineEligible
			? racingLinePlan.cornerPhase
			: RACING_LINE_PHASES.NONE;
		this.state.cornerApexIndex = lineEligible ? racingLinePlan.cornerApexIndex : null;
		this.state.offsetTrackingError = observedSelf.lateralError - currentPathOffset;
		this.state.committedPassOffset = tactics.committedPassOffset ?? null;
		this.state.passCorridorCommitted = tactics.passCorridorCommitted === true;
		this.state.pressureFallbackReason = tactics.pressureFallbackReason ?? null;
		this.state.pressurePhase = tactics.pressurePhase ?? 'NONE';
		this.state.pressureTargetId = tactics.pressureTargetId ?? null;
		this.state.pressureAbortReason = tactics.pressureAbortReason ?? null;
		this.state.recoveryReason = recovery.reason;
		this.state.selectedTrajectory = tactics.selectedTrajectory;
		this.state.trajectoryCandidates = tactics.candidates;
		this.state.lookAheadPoint = follower.target.position;
		return input;
	}

	acknowledgeReset() {
		this.recovery.acknowledgeReset();
		this.pathFollower.reset();
		this.longitudinal.reset();
		this.observationBuffer = [];
		this.pathOffset = 0;
	}

	reset( seed = this.seed ) {
		this.seed = seed | 0;
		this.rng.reset( this.seed );
		this.pathFollower.reset();
		this.racingLinePlanner.reset();
		this.longitudinal.reset();
		this.tactical.reset();
		this.recovery.reset();
		this.observationBuffer = [];
		this.noiseTarget = 0;
		this.noiseValue = 0;
		this.pathOffset = 0;
		this.state = this._createState();
	}

	getState() {
		return {
			...this.state,
			lastInput: { ...this.state.lastInput },
			lookAheadPoint: this.state.lookAheadPoint ? { ...this.state.lookAheadPoint } : null,
			selectedTrajectory: this.state.selectedTrajectory ? { ...this.state.selectedTrajectory } : null,
			trajectoryCandidates: this.state.trajectoryCandidates.map( ( candidate ) => ( { ...candidate } ) ),
		};
	}

}
