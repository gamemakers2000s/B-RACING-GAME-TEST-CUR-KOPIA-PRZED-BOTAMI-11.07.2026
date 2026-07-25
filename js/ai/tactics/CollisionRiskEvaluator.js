import { PREDICTION_HORIZONS, predictOpponentOnTrack } from './OpponentPredictor.js';

function clamp01( value ) {
	return Math.max( 0, Math.min( 1, value ) );
}

function smoothstep( value ) {
	const t = clamp01( value );
	return t * t * ( 3 - 2 * t );
}

function signedTrackDelta( fromS, toS, length, closed = true ) {
	let delta = toS - fromS;
	if ( ! closed ) return delta;
	if ( delta > length * 0.5 ) delta -= length;
	if ( delta < - length * 0.5 ) delta += length;
	return delta;
}

/**
 * @param {{
 *   track: import('../track/TrackNavigationModel.js').TrackNavigationModel,
 *   self: any,
 *   opponents: any[],
 *   targetOffset: number,
 *   safetyMargin: number,
 *   laneChangeSeconds?: number,
 *   horizons?: readonly number[],
 * }} context
 */
export function evaluateCollisionRisk( context ) {
	let risk = 0;
	let minimumDistance = Infinity;
	let minimumLongitudinalClearance = Infinity;
	let minimumLateralClearance = Infinity;
	let collisionTime = null;
	let blockingVehicleId = null;
	let corridorBlocked = false;
	const horizons = context.horizons ?? PREDICTION_HORIZONS;
	for ( const horizon of horizons ) {
		const selfS = context.self.trackS + Math.max( 1, context.self.speed ) * horizon;
		const transition = smoothstep( horizon / Math.max( 0.1, context.laneChangeSeconds ?? 0.9 ) );
		const selfOffset = context.self.lateralError
			+ ( context.targetOffset - context.self.lateralError ) * transition;
		const selfPrediction = context.track.sampleAtS( selfS, selfOffset );
		for ( const opponent of context.opponents ) {
			if ( ! opponent.isActive || opponent.id === context.self.id ) continue;
			const opponentPrediction = predictOpponentOnTrack(
				context.track,
				opponent,
				horizon,
				context.safetyMargin >= 1.1,
			);
			const distance = Math.hypot(
				selfPrediction.position.x - opponentPrediction.position.x,
				selfPrediction.position.z - opponentPrediction.position.z,
			);
			minimumDistance = Math.min( minimumDistance, distance );
			const longitudinalDistance = Math.abs( signedTrackDelta(
				selfPrediction.s,
				opponentPrediction.s,
				context.track.length,
				context.track.closed,
			) );
			const lateralDistance = Math.abs( selfOffset - opponentPrediction.lateralOffset );
			const longitudinalSafe = ( context.self.length + opponent.length ) * 0.5
				+ context.safetyMargin * 0.6;
			const lateralSafe = ( context.self.width + opponent.width ) * 0.5
				+ context.safetyMargin * 0.35;
			const longitudinalClearance = longitudinalDistance - longitudinalSafe;
			const lateralClearance = lateralDistance - lateralSafe;
			if ( longitudinalClearance <= 0 && lateralClearance <= 0 ) corridorBlocked = true;
			minimumLongitudinalClearance = Math.min(
				minimumLongitudinalClearance,
				longitudinalClearance,
			);
			minimumLateralClearance = Math.min( minimumLateralClearance, lateralClearance );
			const normalizedSeparation = Math.hypot(
				longitudinalDistance / Math.max( 0.2, longitudinalSafe ),
				lateralDistance / Math.max( 0.2, lateralSafe ),
			);
			const localRisk = clamp01( ( 1.35 - normalizedSeparation ) / 1.35 );
			const urgency = 1 - horizon / ( horizons[ horizons.length - 1 ] + 0.25 );
			const weightedRisk = localRisk * ( 0.55 + urgency * 0.45 );
			if ( weightedRisk > risk ) {
				risk = weightedRisk;
				collisionTime = horizon;
				blockingVehicleId = opponent.id;
			}
		}
	}
	return {
		risk: clamp01( risk ),
		minimumDistance,
		minimumLongitudinalClearance,
		minimumLateralClearance,
		collisionTime,
		blockingVehicleId,
		corridorBlocked,
	};
}
