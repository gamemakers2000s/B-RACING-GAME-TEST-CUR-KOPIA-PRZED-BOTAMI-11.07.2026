import {
	CONTACT_CANDIDATE_CLASSES,
	VEHICLE_COLLISION_RADIUS,
} from '../config/BotConstants.js';
import {
	TRAFFIC_STYLE_LATERAL_BIAS,
	TRAFFIC_STYLE_PATIENCE,
} from '../config/BotConfig.js';

/**
 * @param {number} selfS
 * @param {number} otherS
 * @param {number} length
 * @param {boolean} [closed]
 */
export function signedTrackDelta( selfS, otherS, length, closed = true ) {
	let delta = otherS - selfS;
	if ( ! closed ) return delta;
	if ( delta > length * 0.5 ) delta -= length;
	if ( delta < - length * 0.5 ) delta += length;
	return delta;
}

/**
 * Longitudinal closing speed in track frame (self chasing from behind).
 * @param {any} self
 * @param {any} opponent
 */
export function relativeClosingSpeed( self, opponent ) {
	return self.speed - opponent.speed;
}

/**
 * Physical center separation relative to summed collision radii.
 * Negative => overlapping spheres by that depth.
 * @param {number} lateralDistance
 * @param {number} radiusSelf
 * @param {number} radiusTarget
 */
export function physicalSeparation( lateralDistance, radiusSelf, radiusTarget ) {
	return lateralDistance - ( radiusSelf + radiusTarget );
}

/**
 * Safety-buffer intrusion using visual width (AI margin), not physics spheres.
 * @param {any} self
 * @param {any} opponent
 * @param {number} targetOffset
 * @param {number} safetyMargin
 */
export function safetyIntrusion( self, opponent, targetOffset, safetyMargin ) {
	const lateralSafe = ( self.width + opponent.width ) * 0.5 + safetyMargin * 0.35;
	const lateralDistance = Math.abs( targetOffset - opponent.lateralError );
	return Math.max( 0, lateralSafe - lateralDistance );
}

/**
 * @deprecated Use physicalSeparation / safetyIntrusion. Kept for older tests.
 */
export function predictedLateralOverlap( self, opponent, targetOffset, safetyMargin ) {
	return safetyIntrusion( self, opponent, targetOffset, safetyMargin );
}

/**
 * @param {{
 *   self: any,
 *   target: any,
 *   candidate: any,
 *   laneChangeSeconds: number,
 * }} value
 */
export function estimatePassTimeSeconds( value ) {
	const closing = Math.max( 0.35, value.self.speed - value.target.speed );
	const gap = Math.max( 0.1, value.candidate.minimumLongitudinalClearance ?? 4 );
	const lateralDelta = Math.abs( value.candidate.offset - value.self.lateralError );
	const laneSeconds = value.laneChangeSeconds * Math.min( 1, lateralDelta / 2.2 );
	return gap / closing + laneSeconds;
}

/**
 * @param {number} styleIndex
 */
export function trafficStyleFromIndex( styleIndex ) {
	const index = ( ( styleIndex % 5 ) + 5 ) % 5;
	return {
		index,
		lateralBiasFactor: TRAFFIC_STYLE_LATERAL_BIAS[ index ],
		preferredSide: index < 2 ? - 1 : index > 2 ? 1 : 0,
		patienceMultiplier: TRAFFIC_STYLE_PATIENCE[ index ],
	};
}

/**
 * Dynamic touch offsets relative to the target's predicted lateral position.
 * @param {{
 *   target: any,
 *   self: any,
 *   desiredTouchDepth: number,
 *   usableLeft: number,
 *   usableRight: number,
 * }} value
 */
export function contactGeometryOffsets( value ) {
	const radiusSelf = value.self.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
	const radiusTarget = value.target.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
	const depth = value.desiredTouchDepth ?? 0.02;
	const separation = radiusSelf + radiusTarget - depth;
	const left = value.target.lateralError - separation;
	const right = value.target.lateralError + separation;
	return [
		clamp( left, - value.usableLeft, value.usableRight ),
		clamp( right, - value.usableLeft, value.usableRight ),
	];
}

function clamp( value, min, max ) {
	return Math.max( min, Math.min( max, value ) );
}

/**
 * @param {{
 *   candidate: any,
 *   self: any,
 *   target: any,
 *   profile: any,
 *   trackHalfWidth: number,
 *   attackTargetId: number | null,
 *   defendingOverlap: boolean,
 *   contactBudgetRemaining: number,
 *   pairOnCooldown: boolean,
 * }} context
 * @returns {'SAFE' | 'CONTROLLED_CONTACT' | 'FORBIDDEN'}
 */
export function classifyPassCandidate( context ) {
	const { candidate, self, target, profile } = context;
	const radiusSelf = self.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
	const radiusTarget = target.collisionRadius ?? VEHICLE_COLLISION_RADIUS;
	const lateralDistance = Math.abs( candidate.offset - target.lateralError );
	const physSep = physicalSeparation( lateralDistance, radiusSelf, radiusTarget );
	const intrusion = safetyIntrusion(
		self,
		target,
		candidate.offset,
		profile.collisionSafetyMargin,
	);
	candidate.physicalSeparation = physSep;
	candidate.safetyIntrusion = intrusion;

	const closing = relativeClosingSpeed( self, target );
	const desiredDepth = profile.desiredTouchDepth ?? 0.02;
	const maxSep = profile.contactPhysicalSeparationMax ?? 0.08;

	const targetTowardEdge = candidate.offset > target.lateralError
		? candidate.offset > 0
		: candidate.offset < 0;
	const targetEdgeClearance = candidate.offset > 0
		? Math.max( 0, ( context.trackHalfWidth ?? 2.5 ) - Math.abs( target.lateralError ) )
		: Math.max( 0, ( context.trackHalfWidth ?? 2.5 ) - Math.abs( target.lateralError ) );
	const pushingToEdge = targetTowardEdge
		&& targetEdgeClearance < ( profile.minEdgeClearanceForContact ?? 0.4 )
		&& Math.sign( candidate.offset - target.lateralError ) === Math.sign( candidate.offset );

	const targetRecovering = target.recoveryState
		&& target.recoveryState !== 'NORMAL'
		&& target.recoveryState !== 'COOLDOWN';
	const bothForward = ( self.headingDot ?? 1 ) > 0.65 && ( target.headingDot ?? 1 ) > 0.65;
	const selfRecovering = self.recoveryState
		&& self.recoveryState !== 'NORMAL'
		&& self.recoveryState !== 'COOLDOWN';

	if ( ! ( candidate.edgeClearance > 0.05 ) || candidate.collisionRisk > 0.98 ) {
		return CONTACT_CANDIDATE_CLASSES.FORBIDDEN;
	}
	if ( targetRecovering || selfRecovering ) {
		return CONTACT_CANDIDATE_CLASSES.FORBIDDEN;
	}

	const laterallySafe = intrusion <= 0;
	const clearCorridor = ! candidate.corridorBlocked && laterallySafe
		&& candidate.collisionRisk <= profile.passRiskLimit;

	if ( clearCorridor ) {
		return CONTACT_CANDIDATE_CLASSES.SAFE;
	}

	if ( ! profile.allowControlledContact ) {
		return CONTACT_CANDIDATE_CLASSES.FORBIDDEN;
	}

	// Physical contact band: slight touch to shallow overlap.
	const inTouchBand = physSep <= maxSep + 1e-9 && physSep >= - desiredDepth - 1e-9;
	if ( physSep < - desiredDepth - 1e-9 ) {
		return CONTACT_CANDIDATE_CLASSES.FORBIDDEN;
	}

	if (
		context.attackTargetId !== target.id
		|| context.defendingOverlap
		|| context.contactBudgetRemaining <= 0
		|| context.pairOnCooldown
		|| ! bothForward
		|| closing > ( profile.maxClosingSpeed ?? 0 )
		|| ! inTouchBand
		|| pushingToEdge
		|| candidate.collisionRisk > ( profile.contactRiskLimit ?? profile.passRiskLimit )
	) {
		return CONTACT_CANDIDATE_CLASSES.FORBIDDEN;
	}

	return CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT;
}
