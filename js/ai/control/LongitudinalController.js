import { BOT_WORLD_SPEED_LIMIT } from '../config/BotConstants.js';
import { COAST_SPEED_DECAY, SPEED_LIMIT_SOURCES } from './SpeedPlanner.js';

export const LONGITUDINAL_MODES = Object.freeze( {
	DRIVE: 'DRIVE',
	COAST: 'COAST',
	BRAKE: 'BRAKE',
} );

export const COAST_REASONS = Object.freeze( {
	NONE: 'NONE',
	CURVE: 'CURVE',
	TRACK_LIMIT: 'TRACK_LIMIT',
	TACTICAL: 'TACTICAL',
	TRAFFIC: 'TRAFFIC',
	STABILITY: 'STABILITY',
} );

function clamp( value, min, max ) {
	return Math.max( min, Math.min( max, value ) );
}

function moveTowards( current, target, maximumDelta ) {
	if ( target > current ) return Math.min( target, current + maximumDelta );
	return Math.max( target, current - maximumDelta );
}

function coastReasonFromSource( source ) {
	if ( source === SPEED_LIMIT_SOURCES.CURVE ) return COAST_REASONS.CURVE;
	if ( source === SPEED_LIMIT_SOURCES.TRACK_LIMIT ) return COAST_REASONS.TRACK_LIMIT;
	if ( source === SPEED_LIMIT_SOURCES.TACTICAL ) return COAST_REASONS.TACTICAL;
	if ( source === SPEED_LIMIT_SOURCES.TRAFFIC ) return COAST_REASONS.TRAFFIC;
	return COAST_REASONS.NONE;
}

/**
 * Peak free-coast deceleration magnitude at current speed (m/s²).
 * @param {number} speed
 */
function coastDecelerationCapacity( speed ) {
	return COAST_SPEED_DECAY * Math.max( 0, speed );
}

export class LongitudinalController {

	constructor() {
		this.throttle = 0;
		this.brake = 0;
		/** @type {string} */
		this.mode = LONGITUDINAL_MODES.DRIVE;
		/** @type {string} */
		this.coastReason = COAST_REASONS.NONE;
		this.coastTicks = 0;
		this.coastCooldownTicks = 0;
		this.rawThrottleDemand = 0;
	}

	/**
	 * @param {{
	 *   currentSpeed: number,
	 *   targetSpeed: number,
	 *   profile: any,
	 *   fixedDeltaSeconds: number,
	 *   speedPlan?: {
	 *     limitingDistance?: number,
	 *     limitingSpeed?: number,
	 *     speedLimitSource?: string,
	 *     requiredDeceleration?: number,
	 *     coastDistance?: number,
	 *   },
	 *   forceCoast?: boolean,
	 *   forceBrake?: boolean,
	 * }} context
	 */
	update( context ) {
		const profile = context.profile;
		const coastEnabled = profile.longitudinalCoastEnabled === true;
		if ( ! coastEnabled ) {
			return this._updateLegacy( context );
		}
		return this._updateWithModes( context );
	}

	/**
	 * @param {{
	 *   currentSpeed: number,
	 *   targetSpeed: number,
	 *   profile: any,
	 *   fixedDeltaSeconds: number,
	 * }} context
	 */
	_updateLegacy( context ) {
		const error = context.targetSpeed - context.currentSpeed;
		let desiredThrottle = 0;
		let desiredBrake = 0;
		if ( context.targetSpeed <= 0.25 ) {
			desiredBrake = 0.75;
		} else if ( error < - 0.35 ) {
			desiredBrake = clamp(
				( - error / 5 ) * context.profile.brakingSafetyMargin,
				0.08,
				1,
			);
		} else {
			const feedForward = context.targetSpeed / BOT_WORLD_SPEED_LIMIT;
			desiredThrottle = clamp(
				feedForward + ( error / BOT_WORLD_SPEED_LIMIT ) * context.profile.throttleAggression,
				0,
				1,
			);
		}
		this.rawThrottleDemand = desiredThrottle;
		const dt = context.fixedDeltaSeconds;
		this.throttle = moveTowards(
			this.throttle,
			desiredThrottle,
			( context.profile.throttleResponsePerSecond ?? 2.8 ) * dt,
		);
		this.brake = moveTowards( this.brake, desiredBrake, 5.5 * dt );
		if ( this.brake > 0.02 ) this.throttle = 0;
		if ( this.throttle > 0.02 ) this.brake = 0;
		this.mode = desiredBrake > 0.02 ? LONGITUDINAL_MODES.BRAKE : LONGITUDINAL_MODES.DRIVE;
		this.coastReason = COAST_REASONS.NONE;
		this.coastTicks = 0;
		return {
			throttle: this.throttle,
			brake: this.brake,
			speedError: error,
			mode: this.mode,
			coastReason: this.coastReason,
			coastTicks: this.coastTicks,
			rawThrottleDemand: this.rawThrottleDemand,
		};
	}

	/**
	 * @param {{
	 *   currentSpeed: number,
	 *   targetSpeed: number,
	 *   profile: any,
	 *   fixedDeltaSeconds: number,
	 *   speedPlan?: {
	 *     limitingDistance?: number,
	 *     limitingSpeed?: number,
	 *     speedLimitSource?: string,
	 *     requiredDeceleration?: number,
	 *     coastDistance?: number,
	 *   },
	 *   forceCoast?: boolean,
	 *   forceBrake?: boolean,
	 * }} context
	 */
	_updateWithModes( context ) {
		const profile = context.profile;
		const error = context.targetSpeed - context.currentSpeed;
		const plan = context.speedPlan ?? {};
		const source = plan.speedLimitSource ?? SPEED_LIMIT_SOURCES.NONE;
		const limitingDistance = Number.isFinite( plan.limitingDistance )
			? plan.limitingDistance
			: Infinity;
		const coastDistance = Number.isFinite( plan.coastDistance ) ? plan.coastDistance : 0;
		const requiredDeceleration = Number.isFinite( plan.requiredDeceleration )
			? plan.requiredDeceleration
			: 0;
		const enterMargin = profile.coastEnterSpeedMargin ?? 0.35;
		const reaccelMargin = profile.coastReaccelSpeedMargin ?? 0.8;
		const minTicks = profile.coastMinTicks ?? 8;
		const maxTicks = profile.coastMaxTicks ?? 24;
		const leadMargin = profile.coastLeadMargin ?? 1;
		const maxOverspeed = profile.coastMaxOverspeed ?? 1.1;
		const coastDecay = profile.coastThrottleDecayPerSecond ?? 12;
		const minCoastSpeed = profile.coastMinSpeed ?? 3;
		const overspeed = context.currentSpeed - context.targetSpeed;
		const coastCapacity = coastDecelerationCapacity( context.currentSpeed );
		const hasLimit = source !== SPEED_LIMIT_SOURCES.NONE
			&& Number.isFinite( limitingDistance );
		const inCoast = this.mode === LONGITUDINAL_MODES.COAST;
		const decelBeyondCoast = hasLimit
			&& requiredDeceleration > coastCapacity + ( inCoast ? 1.6 : 0.75 );
		const canCoastLimit = hasLimit && ! decelBeyondCoast;
		// Prefer COAST over BRAKE whenever free-roll can still make the limit.
		const needsHardBrake = context.forceBrake === true
			|| context.targetSpeed <= 0.25
			|| ( ! inCoast && decelBeyondCoast )
			|| ( inCoast && requiredDeceleration > coastCapacity * 1.35 )
			|| ( ! canCoastLimit && ! inCoast && overspeed > maxOverspeed )
			|| ( ! canCoastLimit && ! inCoast && ! hasLimit && error < - 0.35 );

		const limitingSpeedValue = Number.isFinite( plan.limitingSpeed )
			? plan.limitingSpeed
			: context.targetSpeed;
		const speedToShed = context.currentSpeed - limitingSpeedValue;
		const defaultTimeLeadSeconds = profile.coastExitAtMinTicks === true ? 0.12 : 0.52;
		const timeLeadSeconds = Math.max(
			0,
			profile.coastTimeLeadSeconds ?? defaultTimeLeadSeconds,
		);
		const enterDistance = coastDistance + leadMargin + context.currentSpeed * timeLeadSeconds;
		const limitInCoastRange = hasLimit
			&& limitingDistance <= enterDistance
			&& context.currentSpeed > minCoastSpeed
			&& speedToShed >= enterMargin * 0.35
			&& requiredDeceleration <= coastCapacity + 1.25;

		const stabilityCoast = context.forceCoast === true
			&& context.currentSpeed > minCoastSpeed
			&& ! needsHardBrake;

		if ( this.coastCooldownTicks > 0 ) this.coastCooldownTicks --;

		const leaveCoast = () => {
			this.mode = LONGITUDINAL_MODES.DRIVE;
			this.coastReason = COAST_REASONS.NONE;
			this.coastTicks = 0;
			this.coastCooldownTicks = Math.max( 0, profile.coastCooldownTicks ?? 6 );
		};

		// Mode transitions (safety brake always wins, including during min coast).
		if ( needsHardBrake ) {
			this.mode = LONGITUDINAL_MODES.BRAKE;
			this.coastReason = COAST_REASONS.NONE;
			this.coastTicks = 0;
			this.coastCooldownTicks = 0;
		} else if ( this.mode === LONGITUDINAL_MODES.COAST ) {
			this.coastTicks ++;
			const canLeaveCoast = this.coastTicks >= minTicks;
			const nearLimitSpeed = context.currentSpeed
				<= ( plan.limitingSpeed ?? context.targetSpeed ) + reaccelMargin;
			const exitAtMin = profile.coastExitAtMinTicks === true
				&& this.coastTicks > minTicks;
			if ( this.coastTicks > maxTicks && ! limitInCoastRange && ! stabilityCoast ) {
				leaveCoast();
			} else if ( exitAtMin ) {
				leaveCoast();
			} else if (
				canLeaveCoast
				&& ( nearLimitSpeed || error > reaccelMargin )
				&& ! limitInCoastRange
				&& ! stabilityCoast
			) {
				leaveCoast();
			} else if ( canLeaveCoast && ! limitInCoastRange && ! stabilityCoast ) {
				leaveCoast();
			} else if ( canLeaveCoast && nearLimitSpeed && limitInCoastRange ) {
				leaveCoast();
			}
		} else if ( this.mode === LONGITUDINAL_MODES.BRAKE ) {
			if ( ! needsHardBrake && error > - 0.2 ) {
				this.mode = LONGITUDINAL_MODES.DRIVE;
				this.coastReason = COAST_REASONS.NONE;
				this.coastTicks = 0;
			}
		} else if (
			this.coastCooldownTicks <= 0
			&& ( limitInCoastRange || stabilityCoast )
		) {
			this.mode = LONGITUDINAL_MODES.COAST;
			this.coastReason = stabilityCoast && ! limitInCoastRange
				? COAST_REASONS.STABILITY
				: coastReasonFromSource( source );
			this.coastTicks = 1;
			this.throttle = 0;
			this.brake = 0;
		}

		/** @type {number} */
		let desiredThrottle;
		/** @type {number} */
		let desiredBrake;
		if ( this.mode === LONGITUDINAL_MODES.BRAKE ) {
			desiredThrottle = 0;
			desiredBrake = context.targetSpeed <= 0.25
				? 0.75
				: clamp(
					( Math.max( 0.35, - error ) / 5 ) * profile.brakingSafetyMargin,
					0.08,
					1,
				);
			this.rawThrottleDemand = 0;
		} else if ( this.mode === LONGITUDINAL_MODES.COAST ) {
			desiredThrottle = 0;
			desiredBrake = 0;
			this.rawThrottleDemand = 0;
		} else {
			const feedForward = context.targetSpeed / BOT_WORLD_SPEED_LIMIT;
			desiredThrottle = clamp(
				feedForward + ( error / BOT_WORLD_SPEED_LIMIT ) * profile.throttleAggression,
				0,
				1,
			);
			desiredBrake = 0;
			this.rawThrottleDemand = desiredThrottle;
		}

		const dt = context.fixedDeltaSeconds;
		if ( this.mode === LONGITUDINAL_MODES.COAST ) {
			this.throttle = moveTowards( this.throttle, 0, coastDecay * dt );
			this.brake = 0;
		} else {
			this.throttle = moveTowards(
				this.throttle,
				desiredThrottle,
				( profile.throttleResponsePerSecond ?? 2.8 ) * dt,
			);
			this.brake = moveTowards( this.brake, desiredBrake, 5.5 * dt );
		}
		if ( this.mode === LONGITUDINAL_MODES.BRAKE || this.brake > 0.02 ) {
			this.throttle = 0;
		}
		if ( this.throttle > 0.02 ) this.brake = 0;

		return {
			throttle: this.throttle,
			brake: this.brake,
			speedError: error,
			mode: this.mode,
			coastReason: this.coastReason,
			coastTicks: this.coastTicks,
			rawThrottleDemand: this.rawThrottleDemand,
		};
	}

	reset() {
		this.throttle = 0;
		this.brake = 0;
		this.mode = LONGITUDINAL_MODES.DRIVE;
		this.coastReason = COAST_REASONS.NONE;
		this.coastTicks = 0;
		this.coastCooldownTicks = 0;
		this.rawThrottleDemand = 0;
	}

	/** Drop coast state without wiping throttle smoothing (recovery override). */
	clearCoastMode() {
		this.mode = LONGITUDINAL_MODES.DRIVE;
		this.coastReason = COAST_REASONS.NONE;
		this.coastTicks = 0;
		this.coastCooldownTicks = 0;
	}

}
