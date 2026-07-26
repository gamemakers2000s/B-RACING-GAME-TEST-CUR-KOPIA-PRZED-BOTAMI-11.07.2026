import { VEHICLE_COLLISION_RADIUS } from '../config/BotConstants.js';

const CONTACT_END_GAP_TICKS = 15;
const PRODUCTIVE_WINDOW_TICKS = 120;
const MIN_COAST_EPISODE_TICKS = 6;
const HARMFUL_WINDOW_TICKS = 90;
const HARMFUL_HEADING_HOLD_TICKS = 15;
const HARMFUL_OFFTRACK_HOLD_TICKS = 30;
const STALL_WINDOW_TICKS = 60;
const STALL_MIN_IMPROVEMENT = 0.5;
const PROXIMITY_SLACK = 0.05;

/**
 * @param {number} ax
 * @param {number} az
 * @param {number} bx
 * @param {number} bz
 */
function planarDistance( ax, az, bx, bz ) {
	return Math.hypot( ax - bx, az - bz );
}

export class BotTelemetry {

	/**
	 * @param {number} botId
	 */
	constructor( botId ) {
		this.botId = botId;
		this.reset();
	}

	reset( contactBaseline = 0 ) {
		this.lapTimesTicks = [];
		this.resetCount = 0;
		this.recoveryCount = 0;
		this.contactCount = 0;
		this.offTrackTicks = 0;
		this.lateralErrorSum = 0;
		this.lateralErrorSamples = 0;
		this.maxLateralError = 0;
		this.fullThrottleTicks = 0;
		this.brakingTicks = 0;
		this.driveTicks = 0;
		this.coastTicksTotal = 0;
		this.brakingModeTicks = 0;
		this.coastEpisodes = 0;
		/** @type {number[]} */
		this.coastDurations = [];
		/** @type {Record<string, number>} */
		this.coastTimeByReason = Object.create( null );
		this.liftBeforeBrakeCount = 0;
		this.shortCoastEpisodes = 0;
		this.longitudinalModeChanges = 0;
		this.overtakeAttempts = 0;
		this.overtakePreparations = 0;
		this.completedOvertakes = 0;
		this.abortedOvertakes = 0;
		this.timesPassed = 0;
		this.followTicks = 0;
		this.overtakeTicks = 0;
		this.avoidCollisionTicks = 0;
		this.defenseTicks = 0;
		this.singleFileTicks = 0;
		this.sideBySideTicks = 0;
		this.stalledPassTicks = 0;
		this.bypassAttempts = 0;
		this.completedBypasses = 0;
		this.abortedBypasses = 0;
		this.bypassTicks = 0;
		this.queuedBypassTicks = 0;
		this.trafficBlockRecoveryCount = 0;
		this.backwardDistanceWhileTrafficBlocked = 0;
		this.stationaryTargetContacts = 0;
		this.stationaryPressureContacts = 0;
		this.stationaryTargetMaxDisplacement = 0;
		this.firstBypassDecisionTick = null;
		this.firstBypassPassTick = null;
		this.minApproachSpeed = Infinity;
		this.speedAtObstacleOverlap = null;
		this.firstBrakeGap = null;
		this.brakeTicksBeforePass = 0;
		this.waitBehindObstacleTicks = 0;
		this.waitBehindLaneLeaderTicks = 0;
		this.tacticalStateChanges = 0;
		this.errorCount = 0;
		this.lastError = null;
		this.contactEpisodes = 0;
		this.controlledContactEpisodes = 0;
		this.contactAssistedAiCompletions = 0;
		this.contactAssistedOvertakes = 0;
		this.pressureAttempts = 0;
		this.pressureCompletions = 0;
		this.productiveCompetitiveContacts = 0;
		this.productiveContacts = 0;
		this.harmfulContacts = 0;
		this.longestContactTimeTicks = 0;
		this.longestControlledContactTicks = 0;
		/** @type {Record<string, any>} */
		this.recoveryByReason = Object.create( null );
		/** @type {number[]} */
		this.recoveryDurations = [];
		/** @type {number[]} */
		this.detectToStableMotion = [];
		this.maxRecoveryTimeTicks = 0;
		this._lastLap = 0;
		this._lapStartTick = 0;
		this._lastContacts = contactBaseline;
		this._lastTacticalState = 'RACE';
		this._lastRecoveryState = 'NORMAL';
		/** @type {Set<number>} */
		this._seenContactSequences = new Set();
		/** @type {any | null} */
		this._activeContact = null;
		/** @type {any[]} */
		this._openEpisodes = [];
		this._recoveryStartTick = null;
		this._recoveryIncidentStartTick = null;
		this._recoveryReason = null;
		this._recoveryAttemptPeak = 0;
		this._ticksToReverse = null;
		this._ticksToRealign = null;
		this._ticksToStableMotion = null;
		this._stableMotionHold = 0;
		this._awaitingStableMotion = false;
		this._stableMotionReason = null;
		this._recoveryStartProgress = 0;
		this._passGapHistory = [];
		/** @type {{ id: number, x: number, z: number } | null} */
		this._stationaryObstacleOrigin = null;
		this._lastLongitudinalMode = 'DRIVE';
		this._coastEpisodeTicks = 0;
		this._coastEpisodeQualified = false;
		this._prevWasCoast = false;
		this._coastReasonActive = 'NONE';
		this._lastPressurePhase = 'NONE';
	}

	/**
	 * @param {{
	 *   tick: number,
	 *   state: any,
	 *   input: any,
	 *   vehicle: any,
	 *   vehicles?: readonly any[],
	 *   trackWidth: number,
	 *   entity?: import('../../vehicles/VehicleEntity.js').VehicleEntity | null,
	 * }} value
	 */
	update( value ) {
		const { state, input, vehicle } = value;
		const lateral = Math.abs( state.lateralError ?? vehicle.lateralError ?? 0 );
		this.lateralErrorSum += lateral;
		this.lateralErrorSamples ++;
		this.maxLateralError = Math.max( this.maxLateralError, lateral );
		if ( lateral > value.trackWidth ) this.offTrackTicks ++;
		if ( input.throttle >= 0.98 ) this.fullThrottleTicks ++;
		if ( input.brake > 0.05 ) this.brakingTicks ++;
		const mode = state.longitudinalMode ?? 'DRIVE';
		if ( mode !== this._lastLongitudinalMode ) {
			this.longitudinalModeChanges ++;
			if ( this._lastLongitudinalMode === 'COAST' && mode === 'BRAKE' ) {
				this.liftBeforeBrakeCount ++;
			}
			this._lastLongitudinalMode = mode;
		}
		if ( mode === 'DRIVE' ) this.driveTicks ++;
		else if ( mode === 'COAST' ) this.coastTicksTotal ++;
		else if ( mode === 'BRAKE' ) this.brakingModeTicks ++;

		const coastCandidate = mode === 'COAST'
			&& ( state.recoveryState ?? 'NORMAL' ) === 'NORMAL'
			&& ( vehicle.speed ?? state.currentSpeed ?? 0 ) > 3
			&& input.throttle <= 0.05
			&& input.brake <= 0.05;
		if ( coastCandidate ) {
			this._coastEpisodeTicks ++;
			this._coastReasonActive = state.coastReason ?? 'NONE';
			if ( this._coastEpisodeTicks >= MIN_COAST_EPISODE_TICKS ) {
				this._coastEpisodeQualified = true;
			}
			this.coastTimeByReason[ this._coastReasonActive ] = (
				this.coastTimeByReason[ this._coastReasonActive ] ?? 0
			) + 1;
		} else if ( this._coastEpisodeTicks > 0 ) {
			if ( this._coastEpisodeQualified ) {
				this.coastEpisodes ++;
				this.coastDurations.push( this._coastEpisodeTicks );
			} else if (
				this._coastEpisodeTicks > 0
				&& this._coastEpisodeTicks < MIN_COAST_EPISODE_TICKS
			) {
				this.shortCoastEpisodes ++;
			}
			this._coastEpisodeTicks = 0;
			this._coastEpisodeQualified = false;
			this._coastReasonActive = 'NONE';
		}
		this._prevWasCoast = mode === 'COAST';
		const pressurePhase = state.pressurePhase ?? 'NONE';
		if ( pressurePhase !== this._lastPressurePhase ) {
			if ( pressurePhase === 'APPROACH' ) this.pressureAttempts ++;
			if ( pressurePhase === 'CLEAR' ) this.pressureCompletions ++;
			this._lastPressurePhase = pressurePhase;
		}
		if ( state.tacticalState === 'FOLLOW' ) this.followTicks ++;
		if ( state.tacticalState === 'OVERTAKE_LEFT' || state.tacticalState === 'OVERTAKE_RIGHT' ) {
			this.overtakeTicks ++;
		}
		if ( state.tacticalState === 'AVOID_COLLISION' ) this.avoidCollisionTicks ++;
		if ( state.tacticalState === 'DEFEND' ) this.defenseTicks ++;
		if ( state.tacticalState === 'BYPASS_OBSTACLE' ) this.bypassTicks ++;
		if ( state.tacticalState === 'QUEUE_FOR_BYPASS' ) this.queuedBypassTicks ++;
		if (
			this.firstBypassDecisionTick == null
			&& (
				state.tacticalState === 'BYPASS_OBSTACLE'
				|| state.tacticalState === 'QUEUE_FOR_BYPASS'
				|| state.bypassSide
			)
		) {
			this.firstBypassDecisionTick = value.tick;
		}
		if (
			(
				state.tacticalState === 'BYPASS_OBSTACLE'
				|| state.tacticalState === 'QUEUE_FOR_BYPASS'
			)
			&& this.firstBypassPassTick == null
		) {
			const speed = vehicle.speed ?? state.currentSpeed ?? 0;
			this.minApproachSpeed = Math.min( this.minApproachSpeed, speed );
			if (
				Number.isFinite( state.obstacleGap )
				&& state.obstacleGap <= ( vehicle.length ?? 2.2 ) * 0.55
				&& this.speedAtObstacleOverlap == null
			) {
				this.speedAtObstacleOverlap = speed;
			}
			if ( state.brakeReason && input.brake > 0.05 ) {
				if ( this.firstBrakeGap == null && Number.isFinite( state.obstacleGap ) ) {
					this.firstBrakeGap = state.obstacleGap;
				}
				this.brakeTicksBeforePass ++;
			}
			if ( state.brakeReason === 'LANE_LEADER' || state.bypassLaneLeaderId != null ) {
				if (
					state.tacticalState === 'QUEUE_FOR_BYPASS'
					|| (
						Number.isFinite( state.bypassSpeedLimit )
						&& state.bypassSpeedLimit < speed - 0.2
					)
				) {
					this.waitBehindLaneLeaderTicks ++;
				}
			}
			if (
				state.tacticalState === 'QUEUE_FOR_BYPASS'
				&& state.bypassLaneLeaderId == null
			) {
				this.waitBehindObstacleTicks ++;
			}
		}
		if (
			state.completedBypassTargetId != null
			&& this.firstBypassPassTick == null
		) {
			this.firstBypassPassTick = value.tick;
		}
		if (
			state.recoverySuppressedByTraffic
			&& ( state.progressDelta ?? 0 ) < 0
		) {
			this.backwardDistanceWhileTrafficBlocked += Math.abs( state.progressDelta );
		}
		const opponent = value.vehicles?.find( ( candidate ) => candidate.id === state.opponentId );
		if (
			opponent
			&& state.opponentGap <= 12
			&& Math.abs( vehicle.lateralError - opponent.lateralError ) < 0.8
			&& ( state.tacticalState === 'FOLLOW' || state.tacticalState === 'AVOID_COLLISION' )
		) {
			this.singleFileTicks ++;
		}
		if (
			opponent
			&& Math.abs( state.opponentGap ) <= ( vehicle.length + opponent.length ) * 0.55
			&& Math.abs( vehicle.lateralError - opponent.lateralError ) < 2.2
		) {
			this.sideBySideTicks ++;
		}

		this._updateStalledPass( value );
		this._updateContacts( value );
		this._updateRecovery( value );

		if ( vehicle.lap > this._lastLap ) {
			this.lapTimesTicks.push( value.tick - this._lapStartTick );
			this._lapStartTick = value.tick;
			this._lastLap = vehicle.lap;
		}
		if ( state.tacticalState !== this._lastTacticalState ) {
			this.tacticalStateChanges ++;
			if ( state.tacticalState === 'PREPARE_OVERTAKE' ) this.overtakePreparations ++;
			if ( state.tacticalState === 'OVERTAKE_LEFT' || state.tacticalState === 'OVERTAKE_RIGHT' ) {
				this.overtakeAttempts ++;
			}
			if ( state.tacticalState === 'BYPASS_OBSTACLE' ) this.bypassAttempts ++;
			this._lastTacticalState = state.tacticalState;
		}
		if ( state.completedBypassTargetId != null ) this.completedBypasses ++;
		if ( state.abortedBypassTargetId != null ) this.abortedBypasses ++;
		if ( state.trafficBlockRecovery ) this.trafficBlockRecoveryCount ++;
		this._updateStationaryObstacle( value );
	}

	_updateStationaryObstacle( value ) {
		const { state } = value;
		const obstacleId = state.obstacleTargetId;
		if ( obstacleId == null ) {
			this._stationaryObstacleOrigin = null;
			return;
		}
		const obstacle = value.vehicles?.find( ( candidate ) => candidate.id === obstacleId );
		if ( ! obstacle?.position ) return;
		if (
			! this._stationaryObstacleOrigin
			|| this._stationaryObstacleOrigin.id !== obstacleId
		) {
			this._stationaryObstacleOrigin = {
				id: obstacleId,
				x: obstacle.position.x,
				z: obstacle.position.z,
			};
		}
		const displacement = planarDistance(
			obstacle.position.x,
			obstacle.position.z,
			this._stationaryObstacleOrigin.x,
			this._stationaryObstacleOrigin.z,
		);
		this.stationaryTargetMaxDisplacement = Math.max(
			this.stationaryTargetMaxDisplacement,
			displacement,
		);
	}

	_updateStalledPass( value ) {
		const { state } = value;
		const attacking = state.tacticalState === 'OVERTAKE_LEFT'
			|| state.tacticalState === 'OVERTAKE_RIGHT'
			|| state.tacticalState === 'PREPARE_OVERTAKE';
		if ( ! attacking || ! Number.isFinite( state.opponentGap ) ) {
			this._passGapHistory = [];
			return;
		}
		this._passGapHistory.push( state.opponentGap );
		if ( this._passGapHistory.length > STALL_WINDOW_TICKS ) this._passGapHistory.shift();
		if ( this._passGapHistory.length < STALL_WINDOW_TICKS ) return;
		const oldest = this._passGapHistory[ 0 ];
		const newest = this._passGapHistory[ this._passGapHistory.length - 1 ];
		if ( oldest - newest < STALL_MIN_IMPROVEMENT ) this.stalledPassTicks ++;
	}

	_updateContacts( value ) {
		const { state, vehicle } = value;
		const events = value.entity?.consumeContactEvents?.() ?? [];
		for ( const event of events ) {
			if ( this._seenContactSequences.has( event.sequence ) ) continue;
			this._seenContactSequences.add( event.sequence );
			this.contactCount ++;
			this._openOrExtendEpisode( value, event );
		}

		if ( this._activeContact ) {
			const other = value.vehicles?.find( ( candidate ) => (
				candidate.id === this._activeContact.opponentId
			) );
			const selfRadius = vehicle.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
			const otherRadius = other?.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
			const close = other && planarDistance(
				vehicle.position.x,
				vehicle.position.z,
				other.position.x,
				other.position.z,
			) <= selfRadius + otherRadius + PROXIMITY_SLACK;
			if ( close ) {
				this._activeContact.lastCloseTick = value.tick;
				this._activeContact.durationTicks = value.tick - this._activeContact.startTick + 1;
				this._markControlledContact( this._activeContact, state, value.tick );
			} else if ( value.tick - this._activeContact.lastCloseTick >= CONTACT_END_GAP_TICKS ) {
				this._closeContactEpisode();
			}
		}

		for ( const episode of this._openEpisodes ) {
			if ( episode.resolved ) continue;
			this._resolveEpisodeOutcomes( episode, value );
			if ( value.tick - episode.lastCloseTick > PRODUCTIVE_WINDOW_TICKS ) {
				episode.resolved = true;
			}
		}
		this._openEpisodes = this._openEpisodes.filter( ( episode ) => ! episode.resolved );
		this._lastContacts = vehicle.contacts;
	}

	_openOrExtendEpisode( value, event ) {
		const { state, vehicle } = value;
		const other = value.vehicles?.find( ( candidate ) => candidate.id === event.otherVehicleId );
		const bothNormalBefore = ( state.recoveryState === 'NORMAL' || state.recoveryState === 'COOLDOWN' )
			&& ( ! other || other.recoveryState === 'NORMAL' || other.recoveryState === 'COOLDOWN' || ! other.recoveryState );
		const bothAligned = ( vehicle.headingDot ?? 1 ) > 0.65
			&& ( other?.headingDot ?? 1 ) > 0.65;
		const bothOnTrack = Math.abs( vehicle.lateralError ?? 0 ) <= value.trackWidth
			&& Math.abs( other?.lateralError ?? 0 ) <= value.trackWidth;
		const eligibleForHarm = bothNormalBefore && bothAligned && bothOnTrack
			&& state.recoveryState === 'NORMAL';

		if (
			this._activeContact
			&& this._activeContact.opponentId === event.otherVehicleId
			&& value.tick - this._activeContact.lastCloseTick <= CONTACT_END_GAP_TICKS
		) {
			this._activeContact.lastCloseTick = value.tick;
			this._activeContact.durationTicks = value.tick - this._activeContact.startTick + 1;
			this._activeContact.relativeSpeed = event.planarRelativeSpeed;
			this._markControlledContact( this._activeContact, state, value.tick );
			return;
		}
		if ( this._activeContact ) this._closeContactEpisode();

		this._activeContact = {
			opponentId: event.otherVehicleId,
			startTick: value.tick,
			lastCloseTick: value.tick,
			durationTicks: 1,
			intentional: false,
			controlledCounted: false,
			controlledTicks: 0,
			lastControlledTick: null,
			relativeSpeed: event.planarRelativeSpeed,
			eligibleForHarm,
			productive: false,
			competitiveProductive: false,
			harmful: false,
			headingFailHold: 0,
			offTrackHold: 0,
			resolved: false,
		};
		this.contactEpisodes ++;
		this._markControlledContact( this._activeContact, state, value.tick );
		if ( state.obstacleTargetId === event.otherVehicleId ) {
			this.stationaryTargetContacts ++;
			if ( this._activeContact.intentional ) this.stationaryPressureContacts ++;
		}
		this._openEpisodes.push( this._activeContact );
	}

	_markControlledContact( episode, state, tick ) {
		const targetMatches = state.contactTargetId === episode.opponentId
			|| state.pressureTargetId === episode.opponentId;
		const controlled = targetMatches
			&& ( state.contactIntent === true || state.pressurePhase === 'CONTACT' );
		if ( ! controlled ) return;
		episode.intentional = true;
		if ( ! episode.controlledCounted ) {
			episode.controlledCounted = true;
			this.controlledContactEpisodes ++;
		}
		if ( episode.lastControlledTick !== tick ) {
			episode.controlledTicks ++;
			episode.lastControlledTick = tick;
		}
	}

	_resolveEpisodeOutcomes( episode, value ) {
		const { state, vehicle } = value;
		if (
			! episode.productive
			&& episode.intentional
			&& state.completedPassTargetId === episode.opponentId
			&& value.tick - episode.lastCloseTick <= PRODUCTIVE_WINDOW_TICKS
		) {
			episode.productive = true;
			this.productiveContacts ++;
			this.contactAssistedAiCompletions ++;
		}
		if ( ! episode.eligibleForHarm || episode.harmful ) return;
		if ( value.tick - episode.startTick > HARMFUL_WINDOW_TICKS ) return;

		const other = value.vehicles?.find( ( candidate ) => candidate.id === episode.opponentId );
		const selfRecovering = state.recoveryState !== 'NORMAL' && state.recoveryState !== 'COOLDOWN';
		const otherRecovering = other
			&& other.recoveryState
			&& other.recoveryState !== 'NORMAL'
			&& other.recoveryState !== 'COOLDOWN';
		if ( selfRecovering || otherRecovering || state.recoveryState === 'HARD_RESET_REQUESTED' ) {
			episode.harmful = true;
			this.harmfulContacts ++;
			return;
		}

		const worstHeading = Math.min( vehicle.headingDot ?? 1, other?.headingDot ?? 1 );
		if ( worstHeading < 0.25 ) episode.headingFailHold ++;
		else episode.headingFailHold = 0;
		if ( episode.headingFailHold >= HARMFUL_HEADING_HOLD_TICKS ) {
			episode.harmful = true;
			this.harmfulContacts ++;
			return;
		}

		const offTrack = Math.abs( vehicle.lateralError ?? 0 ) > value.trackWidth
			|| Math.abs( other?.lateralError ?? 0 ) > value.trackWidth;
		if ( offTrack ) episode.offTrackHold ++;
		else episode.offTrackHold = 0;
		if ( episode.offTrackHold >= HARMFUL_OFFTRACK_HOLD_TICKS ) {
			episode.harmful = true;
			this.harmfulContacts ++;
		}
	}

	_closeContactEpisode() {
		if ( ! this._activeContact ) return;
		this.longestContactTimeTicks = Math.max(
			this.longestContactTimeTicks,
			this._activeContact.durationTicks,
		);
		if ( this._activeContact.intentional ) {
			this.longestControlledContactTicks = Math.max(
				this.longestControlledContactTicks,
				this._activeContact.controlledTicks,
			);
		}
		if ( this._activeContact.intentional && ! this._openEpisodes.includes( this._activeContact ) ) {
			/* already counted */
		} else if ( this._activeContact.intentional ) {
			/* intentional counted at open */
		}
		this._activeContact = null;
	}

	/**
	 * Mark an open contact episode as competitively productive once the
	 * independent benchmark confirms a pass against the same opponent.
	 * @param {number} opponentId
	 * @param {number} tick
	 */
	noteCompetitivePass( opponentId, tick ) {
		for ( const episode of this._openEpisodes ) {
			if (
				! episode.competitiveProductive
				&& episode.opponentId === opponentId
				&& tick - episode.lastCloseTick <= PRODUCTIVE_WINDOW_TICKS
			) {
				episode.competitiveProductive = true;
				this.productiveCompetitiveContacts ++;
				if ( episode.intentional ) this.contactAssistedOvertakes ++;
			}
		}
	}

	_recoveryBucket( reason ) {
		if ( ! this.recoveryByReason[ reason ] ) {
			this.recoveryByReason[ reason ] = {
				count: 0,
				detectToReverse: [],
				detectToRealign: [],
				detectToNormal: [],
				detectToStableMotion: [],
				attempts: [],
				recoveredDistance: [],
			};
		}
		return this.recoveryByReason[ reason ];
	}

	_recordStableMotion( ticks, reason ) {
		const bucket = this._recoveryBucket( reason ?? 'UNKNOWN' );
		bucket.detectToStableMotion.push( ticks );
		this.detectToStableMotion.push( ticks );
		this._awaitingStableMotion = false;
		this._stableMotionReason = null;
		this._ticksToStableMotion = ticks;
		this._recoveryIncidentStartTick = null;
	}

	_updateRecovery( value ) {
		const { state } = value;
		if ( state.recoveryState !== this._lastRecoveryState ) {
			if ( this._lastRecoveryState === 'NORMAL' && state.recoveryState !== 'NORMAL' ) {
				// Close out a prior incident that never reached stable motion before re-entry.
				if ( this._awaitingStableMotion && this._recoveryIncidentStartTick !== null ) {
					this._awaitingStableMotion = false;
					this._stableMotionReason = null;
					this._recoveryIncidentStartTick = null;
					this._ticksToStableMotion = null;
					this._stableMotionHold = 0;
				}
				this.recoveryCount ++;
				this._recoveryStartTick = value.tick;
				this._recoveryIncidentStartTick = value.tick;
				this._recoveryReason = state.recoveryReason ?? 'UNKNOWN';
				this._recoveryAttemptPeak = state.recoveryAttempt ?? 0;
				this._ticksToReverse = null;
				this._ticksToRealign = null;
				this._ticksToStableMotion = null;
				this._stableMotionHold = 0;
				this._awaitingStableMotion = true;
				this._stableMotionReason = this._recoveryReason;
				this._recoveryStartProgress = state.trackS ?? 0;
			}
			if ( state.recoveryState === 'REVERSE' && this._ticksToReverse === null && this._recoveryStartTick !== null ) {
				this._ticksToReverse = value.tick - this._recoveryStartTick;
			}
			if ( state.recoveryState === 'REALIGN' && this._ticksToRealign === null && this._recoveryStartTick !== null ) {
				this._ticksToRealign = value.tick - this._recoveryStartTick;
			}
			if (
				this._lastRecoveryState !== 'NORMAL'
				&& state.recoveryState === 'NORMAL'
				&& this._recoveryStartTick !== null
			) {
				const duration = value.tick - this._recoveryStartTick;
				this.recoveryDurations.push( duration );
				this.maxRecoveryTimeTicks = Math.max( this.maxRecoveryTimeTicks, duration );
				const reason = this._recoveryReason ?? 'UNKNOWN';
				const bucket = this._recoveryBucket( reason );
				bucket.count ++;
				if ( this._ticksToReverse !== null ) bucket.detectToReverse.push( this._ticksToReverse );
				if ( this._ticksToRealign !== null ) bucket.detectToRealign.push( this._ticksToRealign );
				bucket.detectToNormal.push( duration );
				if ( this._ticksToStableMotion !== null ) {
					bucket.detectToStableMotion.push( this._ticksToStableMotion );
					this.detectToStableMotion.push( this._ticksToStableMotion );
					this._awaitingStableMotion = false;
					this._stableMotionReason = null;
					this._recoveryIncidentStartTick = null;
				} else {
					this._awaitingStableMotion = true;
					this._stableMotionReason = reason;
				}
				bucket.attempts.push( this._recoveryAttemptPeak );
				bucket.recoveredDistance.push( state.recoveryRecoveredDistance ?? 0 );
				this._recoveryStartTick = null;
				this._recoveryReason = null;
			}
			this._lastRecoveryState = state.recoveryState;
		}
		if ( state.recoveryState !== 'NORMAL' && this._recoveryStartTick !== null ) {
			this._recoveryAttemptPeak = Math.max(
				this._recoveryAttemptPeak,
				state.recoveryAttempt ?? 0,
			);
		}
		// Primary recovery KPI: detect → stable forward motion (may complete after NORMAL).
		if (
			this._awaitingStableMotion
			&& this._ticksToStableMotion === null
			&& this._recoveryIncidentStartTick !== null
		) {
			const speed = state.currentSpeed ?? 0;
			const headingDot = state.headingDot ?? 0;
			const progressDelta = state.progressDelta ?? 0;
			const forwardSpeed = speed * Math.max( 0, headingDot );
			// Positive progress: track delta, or forward speed when s-delta is momentarily flat.
			const stable = speed > 1
				&& headingDot > 0.7
				&& ( progressDelta > 0 || forwardSpeed > 1 );
			if ( stable ) this._stableMotionHold ++;
			else this._stableMotionHold = 0;
			if ( this._stableMotionHold >= 15 ) {
				const ticks = value.tick - this._recoveryIncidentStartTick;
				if ( this._recoveryStartTick !== null ) {
					// Still inside recovery FSM — stash until NORMAL flush.
					this._ticksToStableMotion = ticks;
				} else {
					this._recordStableMotion( ticks, this._stableMotionReason );
				}
			}
		}
	}

	noteReset() {
		this.resetCount ++;
	}

	noteCompletedOvertake() {
		this.completedOvertakes ++;
	}

	noteAbortedOvertake() {
		this.abortedOvertakes ++;
	}

	notePassedBy() {
		this.timesPassed ++;
	}

	noteError( error ) {
		this.errorCount ++;
		this.lastError = error instanceof Error ? error.message : String( error );
	}

	_percentile( values, fraction ) {
		if ( values.length === 0 ) return null;
		const sorted = values.slice().sort( ( a, b ) => a - b );
		const index = Math.min( sorted.length - 1, Math.ceil( sorted.length * fraction ) - 1 );
		return sorted[ Math.max( 0, index ) ];
	}

	toJSON( fixedDeltaSeconds = 1 / 60 ) {
		const passCompletionRate = this.overtakeAttempts > 0
			? this.completedOvertakes / this.overtakeAttempts
			: 0;
		const recoveryByReason = {};
		for ( const [ reason, bucket ] of Object.entries( this.recoveryByReason ) ) {
			recoveryByReason[ reason ] = {
				count: bucket.count,
				medianDetectToNormal: this._percentile( bucket.detectToNormal, 0.5 ),
				p95DetectToNormal: this._percentile( bucket.detectToNormal, 0.95 ),
				maxDetectToNormal: bucket.detectToNormal.length
					? Math.max( ...bucket.detectToNormal )
					: null,
				medianDetectToStableMotion: this._percentile( bucket.detectToStableMotion, 0.5 ),
				p95DetectToStableMotion: this._percentile( bucket.detectToStableMotion, 0.95 ),
				medianAttempts: this._percentile( bucket.attempts, 0.5 ),
				medianRecoveredDistance: this._percentile( bucket.recoveredDistance, 0.5 ),
			};
		}
		const activeControlledTicks = this._activeContact?.intentional
			? this._activeContact.controlledTicks
			: 0;
		return {
			botId: this.botId,
			lapTimes: this.lapTimesTicks.map( ( ticks ) => ticks * fixedDeltaSeconds ),
			resetCount: this.resetCount,
			recoveryCount: this.recoveryCount,
			contactCount: this.contactCount,
			contactEpisodes: this.contactEpisodes,
			controlledContactEpisodes: this.controlledContactEpisodes,
			contactAssistedAiCompletions: this.contactAssistedAiCompletions,
			contactAssistedOvertakes: this.contactAssistedOvertakes,
			pressureAttempts: this.pressureAttempts,
			pressureCompletions: this.pressureCompletions,
			productiveCompetitiveContacts: this.productiveCompetitiveContacts,
			productiveContacts: this.productiveContacts,
			harmfulContacts: this.harmfulContacts,
			longestContactTime: this.longestContactTimeTicks * fixedDeltaSeconds,
			longestControlledContact: Math.max(
				this.longestControlledContactTicks,
				activeControlledTicks,
			) * fixedDeltaSeconds,
			sideBySideTime: this.sideBySideTicks * fixedDeltaSeconds,
			stalledPassTime: this.stalledPassTicks * fixedDeltaSeconds,
			offTrackTime: this.offTrackTicks * fixedDeltaSeconds,
			averageLateralError: this.lateralErrorSamples > 0
				? this.lateralErrorSum / this.lateralErrorSamples
				: 0,
			maxLateralError: this.maxLateralError,
			fullThrottleTime: this.fullThrottleTicks * fixedDeltaSeconds,
			brakingTime: this.brakingTicks * fixedDeltaSeconds,
			driveTime: this.driveTicks * fixedDeltaSeconds,
			coastTime: this.coastTicksTotal * fixedDeltaSeconds,
			brakingModeTime: this.brakingModeTicks * fixedDeltaSeconds,
			coastEpisodes: this.coastEpisodes,
			coastDurations: this.coastDurations.map( ( ticks ) => ticks * fixedDeltaSeconds ),
			coastTimeByReason: Object.fromEntries(
				Object.entries( this.coastTimeByReason ).map( ( [ reason, ticks ] ) => (
					[ reason, ticks * fixedDeltaSeconds ]
				) ),
			),
			liftBeforeBrakeCount: this.liftBeforeBrakeCount,
			shortCoastEpisodes: this.shortCoastEpisodes,
			longitudinalModeChanges: this.longitudinalModeChanges,
			fullThrottleRatio: ( this.driveTicks + this.coastTicksTotal + this.brakingModeTicks ) > 0
				? this.fullThrottleTicks
					/ ( this.driveTicks + this.coastTicksTotal + this.brakingModeTicks )
				: 0,
			coastRatio: ( this.driveTicks + this.coastTicksTotal + this.brakingModeTicks ) > 0
				? this.coastTicksTotal
					/ ( this.driveTicks + this.coastTicksTotal + this.brakingModeTicks )
				: 0,
			brakingRatio: ( this.driveTicks + this.coastTicksTotal + this.brakingModeTicks ) > 0
				? this.brakingModeTicks
					/ ( this.driveTicks + this.coastTicksTotal + this.brakingModeTicks )
				: 0,
			overtakeAttempts: this.overtakeAttempts,
			overtakePreparations: this.overtakePreparations,
			completedOvertakes: this.completedOvertakes,
			abortedOvertakes: this.abortedOvertakes,
			timesPassed: this.timesPassed,
			passCompletionRate,
			followTime: this.followTicks * fixedDeltaSeconds,
			overtakeTime: this.overtakeTicks * fixedDeltaSeconds,
			avoidCollisionTime: this.avoidCollisionTicks * fixedDeltaSeconds,
			defenseTime: this.defenseTicks * fixedDeltaSeconds,
			bypassAttempts: this.bypassAttempts,
			completedBypasses: this.completedBypasses,
			abortedBypasses: this.abortedBypasses,
			bypassTime: this.bypassTicks * fixedDeltaSeconds,
			queuedBypassTime: this.queuedBypassTicks * fixedDeltaSeconds,
			trafficBlockRecoveryCount: this.trafficBlockRecoveryCount,
			backwardDistanceWhileTrafficBlocked: this.backwardDistanceWhileTrafficBlocked,
			stationaryTargetContacts: this.stationaryTargetContacts,
			stationaryPressureContacts: this.stationaryPressureContacts,
			stationaryTargetMaxDisplacement: this.stationaryTargetMaxDisplacement,
			firstBypassDecisionTime: this.firstBypassDecisionTick == null
				? null
				: this.firstBypassDecisionTick * fixedDeltaSeconds,
			firstBypassPassTime: this.firstBypassPassTick == null
				? null
				: this.firstBypassPassTick * fixedDeltaSeconds,
			minApproachSpeed: Number.isFinite( this.minApproachSpeed )
				? this.minApproachSpeed
				: null,
			speedAtObstacleOverlap: this.speedAtObstacleOverlap,
			firstBrakeGap: this.firstBrakeGap,
			brakeTimeBeforePass: this.brakeTicksBeforePass * fixedDeltaSeconds,
			waitBehindObstacleTime: this.waitBehindObstacleTicks * fixedDeltaSeconds,
			waitBehindLaneLeaderTime: this.waitBehindLaneLeaderTicks * fixedDeltaSeconds,
			singleFileTime: this.singleFileTicks * fixedDeltaSeconds,
			tacticalStateChanges: this.tacticalStateChanges,
			recoveryByReason,
			recoveryDurations: this.recoveryDurations.map( ( ticks ) => ticks * fixedDeltaSeconds ),
			detectToStableMotion: this.detectToStableMotion.map( ( ticks ) => ticks * fixedDeltaSeconds ),
			maxRecoveryTime: this.maxRecoveryTimeTicks * fixedDeltaSeconds,
			medianRecoveryTime: this._percentile( this.recoveryDurations, 0.5 ) !== null
				? this._percentile( this.recoveryDurations, 0.5 ) * fixedDeltaSeconds
				: null,
			p95RecoveryTime: this._percentile( this.recoveryDurations, 0.95 ) !== null
				? this._percentile( this.recoveryDurations, 0.95 ) * fixedDeltaSeconds
				: null,
			medianDetectToStableMotion: this._percentile( this.detectToStableMotion, 0.5 ) !== null
				? this._percentile( this.detectToStableMotion, 0.5 ) * fixedDeltaSeconds
				: null,
			p95DetectToStableMotion: this._percentile( this.detectToStableMotion, 0.95 ) !== null
				? this._percentile( this.detectToStableMotion, 0.95 ) * fixedDeltaSeconds
				: null,
			errorCount: this.errorCount,
			lastError: this.lastError,
		};
	}

}
