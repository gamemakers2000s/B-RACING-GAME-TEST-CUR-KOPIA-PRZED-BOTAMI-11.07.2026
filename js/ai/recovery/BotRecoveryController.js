import { BOT_RECOVERY_STATES } from '../config/BotConstants.js';
import { StuckDetector } from './StuckDetector.js';

function clamp( value, min, max ) {
	return Math.max( min, Math.min( max, value ) );
}

export class BotRecoveryController {

	/**
	 * @param {{ botId: number }} options
	 */
	constructor( options ) {
		this.botId = options.botId;
		/** @type {string} */
		this.state = BOT_RECOVERY_STATES.NORMAL;
		this.stateTicks = 0;
		this.totalTicks = 0;
		this.attempts = 0;
		this.reason = null;
		this.detector = new StuckDetector();
		this._reverseStartWorld = null;
		this._reverseStartHeadingDot = null;
		this._realignStableTicks = 0;
		this._returnStableTicks = 0;
		this._recoveredDistance = 0;
		this._pendingDetectorCooldown = 0;
		this._healthyExitTicks = 0;
	}

	/**
	 * @param {{
	 *   normalInput: import('../BotInput.js').BotInput,
	 *   normalSteer: number,
	 *   speed: number,
	 *   progressDelta: number,
	 *   lateralError: number,
	 *   trackWidth: number,
	 *   headingDot: number,
	 *   headingError?: number,
	 *   yawRate?: number,
	 *   wrongWayTicks: number,
	 *   contacts: number,
	 *   profile: any,
	 *   outOfBounds?: boolean,
	 *   raceActive?: boolean,
	 *   trackS?: number,
	 *   worldPosition?: { x: number, y?: number, z: number },
	 *   suppressTrafficStall?: boolean,
	 * }} context
	 */
	update( context ) {
		this.stateTicks ++;
		if ( this.state !== BOT_RECOVERY_STATES.NORMAL ) this.totalTicks ++;
		if ( context.outOfBounds ) {
			this.state = BOT_RECOVERY_STATES.HARD_RESET_REQUESTED;
			this.reason = 'OUT_OF_BOUNDS';
		}

		const profile = context.profile;
		if (
			context.suppressTrafficStall
			&& this.state !== BOT_RECOVERY_STATES.NORMAL
			&& this.state !== BOT_RECOVERY_STATES.HARD_RESET_REQUESTED
			&& ( this.reason === 'NO_PROGRESS' || this.reason === 'COLLISION_STALL' )
		) {
			this._finishToNormal( profile );
			return this._passive( context.normalInput );
		}
		const suspectedMax = profile.recoverySuspectedMaxTicks ?? 12;
		const assessMax = profile.recoveryAssessMaxTicks ?? 24;
		const reverseMax = profile.recoveryReverseMaxTicks ?? 72;
		const realignMax = profile.recoveryRealignMaxTicks ?? 120;
		const returnMax = profile.recoveryReturnMaxTicks ?? 150;
		const cooldownMax = profile.recoveryCooldownTicks ?? 150;
		const returnThrottle = profile.recoveryReturnThrottle ?? 0.48;
		const reverseBrake = profile.recoveryReverseBrake ?? 0.58;

		if (
			profile.recoveryHealthyEarlyExit
			&& this.state !== BOT_RECOVERY_STATES.NORMAL
			&& this.state !== BOT_RECOVERY_STATES.HARD_RESET_REQUESTED
			&& this.reason !== 'OUT_OF_BOUNDS'
		) {
			const onTrack = Math.abs( context.lateralError )
				<= context.trackWidth * ( profile.recoveryReturnLateralFactor ?? 0.6 );
			const healthy = context.headingDot >= ( profile.recoveryHealthyExitHeadingDot ?? 0.7 )
				&& onTrack
				&& context.progressDelta > 0
				&& context.speed >= ( profile.recoveryHealthyExitSpeed ?? 0.75 );
			if ( healthy ) this._healthyExitTicks ++;
			else this._healthyExitTicks = 0;
			if ( this._healthyExitTicks >= ( profile.recoveryHealthyExitTicks ?? 12 ) ) {
				this._finishToNormal( profile );
				return this._passive( context.normalInput );
			}
		} else {
			this._healthyExitTicks = 0;
		}

		if ( this.state === BOT_RECOVERY_STATES.NORMAL ) {
			const reason = this.detector.update( {
				speed: context.speed,
				throttle: context.normalInput.throttle,
				progressDelta: context.progressDelta,
				lateralError: context.lateralError,
				trackWidth: context.trackWidth,
				wrongWayTicks: context.wrongWayTicks,
				headingDot: context.headingDot,
				yawRate: context.yawRate,
				contacts: context.contacts,
				raceActive: context.raceActive,
				patienceTicks: profile.recoveryPatienceTicks,
				wrongWayTriggerTicks: profile.recoveryWrongWayTicks,
				noProgressTriggerTicks: profile.recoveryNoProgressTicks,
				collisionStallTriggerTicks: profile.recoveryCollisionStallTicks,
				offTrackTriggerTicks: profile.recoveryOffTrackTicks,
				localWrongWay: profile.recoveryLocalWrongWay === true,
				wrongWayArmHeading: profile.recoveryWrongWayArmHeading,
				wrongWayProgressMax: profile.recoveryWrongWayProgressMax,
				wrongWayClearTicks: profile.recoveryWrongWayClearTicks,
				detectorCooldownTicks: profile.recoveryDetectorCooldownTicks,
				suppressTrafficStall: context.suppressTrafficStall === true,
			} );
			if ( reason ) {
				this.reason = reason;
				this._recoveredDistance = 0;
				this._pendingDetectorCooldown = profile.recoveryDetectorCooldownTicks ?? 0;
				this._transition( BOT_RECOVERY_STATES.SUSPECTED_STUCK );
			} else {
				return this._passive( context.normalInput );
			}
		}

		if ( context.progressDelta > 0 ) {
			this._recoveredDistance += context.progressDelta;
		} else if ( context.worldPosition && this._reverseStartWorld ) {
			const moved = Math.hypot(
				context.worldPosition.x - this._reverseStartWorld.x,
				context.worldPosition.z - this._reverseStartWorld.z,
			);
			this._recoveredDistance = Math.max( this._recoveredDistance, moved );
		}

		if ( this.state === BOT_RECOVERY_STATES.SUSPECTED_STUCK ) {
			const skipLongBrake = profile.recoverySkipLongBrakeWhenWrongWaySlow
				&& this.reason === 'WRONG_WAY'
				&& context.speed < 1;
			if ( skipLongBrake || this.stateTicks >= suspectedMax ) {
				this._transition(
					skipLongBrake
						? BOT_RECOVERY_STATES.REVERSE
						: BOT_RECOVERY_STATES.BRAKE_AND_ASSESS,
				);
			}
			return this._result( 0, 0.65, 0 );
		}
		if ( this.state === BOT_RECOVERY_STATES.BRAKE_AND_ASSESS ) {
			const skipLongBrake = profile.recoverySkipLongBrakeWhenWrongWaySlow
				&& this.reason === 'WRONG_WAY'
				&& context.speed < 1;
			if ( skipLongBrake || this.stateTicks >= assessMax ) {
				this._transition( BOT_RECOVERY_STATES.REVERSE );
			}
			return this._result( 0, 0.82, 0 );
		}
		if ( this.state === BOT_RECOVERY_STATES.REVERSE ) {
			if ( this.stateTicks === 1 ) {
				this._reverseStartWorld = context.worldPosition
					? { x: context.worldPosition.x, z: context.worldPosition.z }
					: null;
				this._reverseStartHeadingDot = context.headingDot;
			}
			const headingError = context.headingError ?? 0;
			let reverseSteer;
			if ( profile.recoverySignedHeadingSteer ) {
				reverseSteer = clamp( - Math.sign( headingError || ( ( this.botId + this.attempts ) % 2 === 0 ? - 1 : 1 ) ) * 0.58, - 0.75, 0.75 );
			} else {
				reverseSteer = Math.abs( context.normalSteer ) > 0.08
					? - context.normalSteer
					: ( ( this.botId + this.attempts ) % 2 === 0 ? - 0.58 : 0.58 );
			}
			const backedDistance = this._reverseStartWorld && context.worldPosition
				? Math.hypot(
					context.worldPosition.x - this._reverseStartWorld.x,
					context.worldPosition.z - this._reverseStartWorld.z,
				)
				: 0;
			const headingImprove = context.headingDot - ( this._reverseStartHeadingDot ?? context.headingDot );
			const earlyExit = profile.recoveryEarlyExit
				&& this.stateTicks >= ( profile.recoveryReverseMinTicks ?? 12 )
				&& (
					backedDistance >= ( profile.recoveryReverseMinDistance ?? 1.25 )
					|| headingImprove >= ( profile.recoveryReverseHeadingImprove ?? 0.25 )
				);
			if ( earlyExit || this.stateTicks >= reverseMax ) {
				this._transition( BOT_RECOVERY_STATES.REALIGN );
			}
			return this._result( 0, reverseBrake, clamp( reverseSteer, - 0.75, 0.75 ) );
		}
		if ( this.state === BOT_RECOVERY_STATES.REALIGN ) {
			const lateralOk = Math.abs( context.lateralError )
				< context.trackWidth * ( profile.recoveryRealignLateralFactor ?? 0.92 );
			const headingOk = context.headingDot > ( profile.recoveryRealignHeadingDot ?? 0.42 );
			const stableNeed = profile.recoveryRealignStableTicks ?? 20;
			let realignReady;
			if ( profile.recoveryEarlyExit ) {
				if ( lateralOk && headingOk ) this._realignStableTicks ++;
				else this._realignStableTicks = 0;
				realignReady = this._realignStableTicks >= stableNeed;
			} else {
				realignReady = lateralOk && headingOk && this.stateTicks > stableNeed;
			}
			if ( realignReady ) {
				this._transition( BOT_RECOVERY_STATES.RETURN_TO_PATH );
			} else if ( this.stateTicks >= realignMax ) {
				this.attempts ++;
				this._transition( BOT_RECOVERY_STATES.REVERSE );
			}
			const steer = profile.recoverySignedHeadingSteer && Number.isFinite( context.headingError )
				? clamp( - context.headingError * 1.35, - 1, 1 )
				: clamp( context.normalSteer * 1.35, - 1, 1 );
			return this._result( 0.38, 0, steer );
		}
		if ( this.state === BOT_RECOVERY_STATES.RETURN_TO_PATH ) {
			const lateralOk = Math.abs( context.lateralError )
				< context.trackWidth * ( profile.recoveryReturnLateralFactor ?? 0.6 );
			const headingOk = context.headingDot > ( profile.recoveryReturnHeadingDot ?? 0.72 );
			const stableNeed = profile.recoveryReturnStableTicks ?? 30;
			let returnReady;
			if ( profile.recoveryEarlyExit || profile.recoveryImmediateNormalOnStable ) {
				if ( lateralOk && headingOk ) this._returnStableTicks ++;
				else this._returnStableTicks = 0;
				returnReady = this._returnStableTicks >= stableNeed;
			} else {
				returnReady = lateralOk && headingOk && this.stateTicks > stableNeed;
			}
			if ( returnReady ) {
				if ( profile.recoveryImmediateNormalOnStable || cooldownMax <= 0 ) {
					this._finishToNormal( profile );
				} else {
					this._transition( BOT_RECOVERY_STATES.COOLDOWN );
				}
			} else if ( this.stateTicks > returnMax ) {
				this.attempts ++;
				this._transition( BOT_RECOVERY_STATES.REVERSE );
			}
			let throttle;
			let brake;
			if ( profile.recoveryForceReturnThrottle && context.headingDot > 0.5 ) {
				throttle = Math.max( returnThrottle, 0.55 );
				brake = 0;
			} else if ( profile.recoveryForceReturnThrottle ) {
				throttle = returnThrottle;
				brake = context.normalInput.brake;
			} else {
				throttle = Math.min( context.normalInput.throttle, returnThrottle );
				brake = context.normalInput.brake;
			}
			return this._result( throttle, brake, context.normalSteer );
		}
		if ( this.state === BOT_RECOVERY_STATES.COOLDOWN ) {
			if ( this.stateTicks > cooldownMax ) {
				this._finishToNormal( profile );
			}
			return this._result(
				Math.min( context.normalInput.throttle, 0.56 ),
				context.normalInput.brake,
				context.normalSteer,
			);
		}
		return {
			input: {
				throttle: 0,
				brake: 1,
				steer: 0,
				handbrake: false,
				resetRequest: true,
			},
			state: BOT_RECOVERY_STATES.HARD_RESET_REQUESTED,
			reason: this.reason,
			started: false,
			attempt: this.attempts,
			stateTicks: this.stateTicks,
			totalTicks: this.totalTicks,
			recoveredDistance: this._recoveredDistance,
		};
	}

	_finishToNormal( profile ) {
		this._transition( BOT_RECOVERY_STATES.NORMAL );
		this.reason = null;
		this.attempts = 0;
		this.totalTicks = 0;
		const detectorCooldown = profile.recoveryDetectorCooldownTicks ?? 0;
		// Only apply detector arm/cooldown hysteresis when the experiment uses it.
		// Control must not disarm on every recovery exit (stale wrong-way counters).
		if ( profile.recoveryLocalWrongWay === true || detectorCooldown > 0 ) {
			this.detector.beginIncidentCooldown( detectorCooldown );
		}
	}

	_passive( normalInput ) {
		return {
			input: normalInput,
			state: this.state,
			reason: null,
			started: false,
			attempt: this.attempts,
			stateTicks: this.stateTicks,
			totalTicks: this.totalTicks,
			recoveredDistance: 0,
		};
	}

	_result( throttle, brake, steer ) {
		return {
			input: {
				throttle,
				brake,
				steer,
				handbrake: false,
				resetRequest: false,
			},
			state: this.state,
			reason: this.reason,
			started: this.state === BOT_RECOVERY_STATES.SUSPECTED_STUCK && this.stateTicks === 1,
			attempt: this.attempts,
			stateTicks: this.stateTicks,
			totalTicks: this.totalTicks,
			recoveredDistance: this._recoveredDistance,
		};
	}

	_transition( state ) {
		this.state = state;
		this.stateTicks = 0;
		this._realignStableTicks = 0;
		this._returnStableTicks = 0;
		this._healthyExitTicks = 0;
		if ( state === BOT_RECOVERY_STATES.REVERSE ) {
			this._reverseStartWorld = null;
			this._reverseStartHeadingDot = null;
		}
	}

	acknowledgeReset() {
		this._transition( BOT_RECOVERY_STATES.COOLDOWN );
		this.reason = null;
		this.attempts = 0;
		this.totalTicks = 0;
		this._recoveredDistance = 0;
		this.detector.reset();
	}

	reset() {
		this.state = BOT_RECOVERY_STATES.NORMAL;
		this.stateTicks = 0;
		this.totalTicks = 0;
		this.attempts = 0;
		this.reason = null;
		this._reverseStartWorld = null;
		this._reverseStartHeadingDot = null;
		this._realignStableTicks = 0;
		this._returnStableTicks = 0;
		this._recoveredDistance = 0;
		this.detector.reset();
		this._healthyExitTicks = 0;
	}

}
