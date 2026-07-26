import { BOT_WORLD_SPEED_LIMIT } from '../config/BotConstants.js';

/** Free-rolling speed decay used for coast distance (matches vehicle damping approx). */
export const COAST_SPEED_DECAY = 1.6;

export const SPEED_LIMIT_SOURCES = Object.freeze( {
	NONE: 'NONE',
	CURVE: 'CURVE',
	TRACK_LIMIT: 'TRACK_LIMIT',
	TACTICAL: 'TACTICAL',
	TRAFFIC: 'TRAFFIC',
} );

function clamp( value, min, max ) {
	return Math.max( min, Math.min( max, value ) );
}

/**
 * Approximate free-rolling distance to shed speed: v(t)=v0·exp(-1.6t)
 * → coastDistance ≈ (v0 − vLimit) / 1.6.
 * @param {number} currentSpeed
 * @param {number} limitingSpeed
 */
export function estimateCoastDistance( currentSpeed, limitingSpeed ) {
	if ( ! Number.isFinite( currentSpeed ) || ! Number.isFinite( limitingSpeed ) ) return 0;
	if ( currentSpeed <= limitingSpeed ) return 0;
	return ( currentSpeed - limitingSpeed ) / COAST_SPEED_DECAY;
}

/**
 * @param {number} currentSpeed
 * @param {number} limitingSpeed
 * @param {number} limitingDistance
 */
export function estimateRequiredDeceleration( currentSpeed, limitingSpeed, limitingDistance ) {
	if (
		! Number.isFinite( currentSpeed )
		|| ! Number.isFinite( limitingSpeed )
		|| ! Number.isFinite( limitingDistance )
		|| limitingDistance <= 1e-4
		|| currentSpeed <= limitingSpeed
	) {
		return 0;
	}
	return Math.max(
		0,
		( currentSpeed * currentSpeed - limitingSpeed * limitingSpeed ) / ( 2 * limitingDistance ),
	);
}

/**
 * @param {{
 *   track: import('../track/TrackNavigationModel.js').TrackNavigationModel,
 *   s: number,
 *   speed: number,
 *   profile: any,
 *   tacticalSpeedLimit?: number,
 *   tacticalLimitDistance?: number,
 *   speedLimitSourceHint?: string,
 * }} context
 */
export function planTargetSpeed( context ) {
	const lookDistance = clamp(
		5 + context.speed * 0.9 * context.profile.brakingSafetyMargin,
		6,
		25,
	);
	const samples = 10;
	const freeCruise = BOT_WORLD_SPEED_LIMIT * context.profile.targetSpeedMultiplier;
	let targetSpeed = freeCruise;
	let limitingS = context.s;

	// Braking-limited cruise target (existing regulator behaviour).
	for ( let index = 0; index <= samples; index ++ ) {
		const distance = lookDistance * index / samples;
		const point = context.track.sampleAtS( context.s + distance );
		const curvatureLimit = Math.sqrt(
			context.profile.lateralAccelerationLimit
			/ Math.max( 1e-4, Math.abs( point.curvature ) ),
		);
		const localLimit = Math.min( point.baseSpeedLimit, curvatureLimit )
			* context.profile.targetSpeedMultiplier;
		const brakingLimit = Math.sqrt(
			Math.max( 0, localLimit * localLimit + 2 * 10.5 * distance ),
		) / context.profile.brakingSafetyMargin;
		if ( brakingLimit < targetSpeed ) {
			targetSpeed = brakingLimit;
			limitingS = point.s;
		}
	}

	// Separate upcoming slowdown for lift-and-coast: the lowest local limit
	// ahead, even when the braking envelope has not yet pulled targetSpeed down.
	const coastLatScale = Number.isFinite( context.profile.coastLateralAccelerationScale )
		? context.profile.coastLateralAccelerationScale
		: 1;
	const coastLatAcc = context.profile.lateralAccelerationLimit * coastLatScale;
	let upcomingSpeed = freeCruise;
	let upcomingDistance = Infinity;
	/** @type {string} */
	let upcomingSource = SPEED_LIMIT_SOURCES.NONE;
	for ( let index = 0; index <= samples; index ++ ) {
		const distance = lookDistance * index / samples;
		const point = context.track.sampleAtS( context.s + distance );
		const curvatureLimit = Math.sqrt(
			coastLatAcc / Math.max( 1e-4, Math.abs( point.curvature ) ),
		);
		const trackCap = point.baseSpeedLimit * context.profile.targetSpeedMultiplier;
		const curveCap = curvatureLimit * context.profile.targetSpeedMultiplier;
		const localLimit = Math.min( trackCap, curveCap );
		const localSource = curveCap <= trackCap + 1e-6
			? SPEED_LIMIT_SOURCES.CURVE
			: SPEED_LIMIT_SOURCES.TRACK_LIMIT;
		if ( localLimit < upcomingSpeed - 0.05 ) {
			upcomingSpeed = localLimit;
			upcomingDistance = distance;
			upcomingSource = localSource;
		}
	}

	if ( Number.isFinite( context.tacticalSpeedLimit ) ) {
		const tacticalCap = context.tacticalSpeedLimit;
		if ( tacticalCap < targetSpeed ) {
			targetSpeed = tacticalCap;
		}
		if ( tacticalCap < upcomingSpeed - 0.05 ) {
			upcomingSpeed = tacticalCap;
			upcomingDistance = Number.isFinite( context.tacticalLimitDistance )
				? Math.max( 0, context.tacticalLimitDistance )
				: 0;
			upcomingSource = context.speedLimitSourceHint === SPEED_LIMIT_SOURCES.TRAFFIC
				? SPEED_LIMIT_SOURCES.TRAFFIC
				: SPEED_LIMIT_SOURCES.TACTICAL;
		}
	}

	const meaningfulUpcoming = upcomingSource !== SPEED_LIMIT_SOURCES.NONE
		&& upcomingSpeed < freeCruise - 0.2
		&& context.speed > upcomingSpeed + 0.15
		&& Number.isFinite( upcomingDistance );

	const limitingDistance = meaningfulUpcoming ? upcomingDistance : 0;
	const limitingSpeed = meaningfulUpcoming ? upcomingSpeed : targetSpeed;
	/** @type {string} */
	const speedLimitSource = meaningfulUpcoming ? upcomingSource : SPEED_LIMIT_SOURCES.NONE;
	const coastDistance = meaningfulUpcoming
		? estimateCoastDistance( context.speed, limitingSpeed )
		: 0;
	const requiredDeceleration = meaningfulUpcoming
		? estimateRequiredDeceleration( context.speed, limitingSpeed, limitingDistance )
		: 0;

	return {
		targetSpeed: clamp( targetSpeed, 0, BOT_WORLD_SPEED_LIMIT ),
		limitingS,
		lookDistance,
		limitingDistance,
		limitingSpeed: clamp( limitingSpeed, 0, BOT_WORLD_SPEED_LIMIT ),
		speedLimitSource,
		requiredDeceleration,
		coastDistance,
	};
}
