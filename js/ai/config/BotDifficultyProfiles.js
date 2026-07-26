/**
 * @typedef {{
 *   id: string,
 *   label: string,
 *   targetSpeedMultiplier: number,
 *   lateralAccelerationLimit: number,
 *   brakingSafetyMargin: number,
 *   throttleAggression: number,
 *   steeringGain: number,
 *   headingControlGain?: number,
 *   steeringRateLimit: number,
 *   lookAheadMultiplier: number,
 *   reactionDelayTicks: number,
 *   controlNoiseAmplitude: number,
 *   controlNoiseFrequency: number,
 *   collisionSafetyMargin: number,
 *   overtakeRiskTolerance: number,
 *   defenseAggression: number,
 *   recoveryPatienceTicks: number,
 *   recoveryWrongWayTicks: number,
 *   recoveryNoProgressTicks: number,
 *   recoveryCollisionStallTicks: number,
 *   recoveryOffTrackTicks: number,
 *   recoveryAssessMaxTicks: number,
 *   recoveryReverseMaxTicks: number,
 *   recoveryRealignMaxTicks: number,
 *   recoveryReturnMaxTicks: number,
 *   recoveryCooldownTicks: number,
 *   recoveryReturnThrottle: number,
 *   recoveryEarlyExit: boolean,
 *   recoverySkipLongBrakeWhenWrongWaySlow: boolean,
 *   recoveryReverseMinTicks: number,
 *   recoveryReverseMinDistance: number,
 *   recoveryReverseHeadingImprove: number,
 *   recoveryRealignStableTicks: number,
 *   recoveryRealignHeadingDot: number,
 *   recoveryRealignLateralFactor: number,
 *   recoveryReturnStableTicks: number,
 *   recoveryReturnHeadingDot: number,
 *   recoveryReturnLateralFactor: number,
 *   allowControlledContact: boolean,
 *   requireCorridorClear: boolean,
 *   contactRiskLimit: number,
 *   maxClosingSpeed: number,
 *   maxPredictedLateralOverlap: number,
 *   contactBudgetTicks: number,
 *   contactPairCooldownTicks: number,
 *   minEdgeClearanceForContact: number,
 *   preferSafePassTimeSlack: number,
 *   contactSpeedAdvantageCap: number,
 *   passMaxTicks: number,
 *   allowPreOverlapSideSwitch: boolean,
 *   sideSwitchMinTimeGain: number,
 *   holdCorridorAfterAbort: boolean,
 *   trafficStyleEnabled: boolean,
 *   coastTimeLeadSeconds?: number,
 *   edgeSafetyMargin: number,
 *   trajectoryCommitmentTicks: number,
 *   stabilitySlipThreshold: number,
 *   stabilityYawThreshold: number,
 *   stabilityHeadingThreshold: number,
 *   lateralControlGain: number,
 *   racingLineBias: number,
 *   curvatureFeedForwardGain: number,
 *   attackDistance: number,
 *   minimumPassSpeedAdvantage: number,
 *   passRiskLimit: number,
 *   overtakePrepareTicks: number,
 *   laneChangeSeconds: number,
 *   passClearance: number,
 *   passConfirmTicks: number,
 *   defenseCooldownTicks: number,
 * }} BotDifficultyProfile
 */

/** @type {Record<string, any>} */
const PROFILE_DATA = {
	easy: {
		id: 'easy',
		label: 'Easy',
		targetSpeedMultiplier: 0.66,
		lateralAccelerationLimit: 13,
		brakingSafetyMargin: 1.32,
		throttleAggression: 0.72,
		steeringGain: 0.88,
		steeringRateLimit: 2.4,
		lookAheadMultiplier: 1.18,
		reactionDelayTicks: 8,
		controlNoiseAmplitude: 0.035,
		controlNoiseFrequency: 45,
		collisionSafetyMargin: 1.45,
		overtakeRiskTolerance: 0.22,
		defenseAggression: 0.08,
		recoveryPatienceTicks: 210,
		edgeSafetyMargin: 0.72,
		trajectoryCommitmentTicks: 150,
		stabilitySlipThreshold: 1.9,
		stabilityYawThreshold: 2.1,
		stabilityHeadingThreshold: 0.9,
		lateralControlGain: 0.105,
		racingLineBias: 0,
		curvatureFeedForwardGain: 0.18,
		attackDistance: 12,
		minimumPassSpeedAdvantage: 1,
		passRiskLimit: 0.48,
		overtakePrepareTicks: 18,
		laneChangeSeconds: 1.1,
		passClearance: 3,
		passConfirmTicks: 15,
		defenseCooldownTicks: 180,
	},
	medium: {
		id: 'medium',
		label: 'Medium',
		targetSpeedMultiplier: 0.82,
		lateralAccelerationLimit: 16,
		brakingSafetyMargin: 1.15,
		throttleAggression: 0.86,
		steeringGain: 1,
		steeringRateLimit: 3.2,
		lookAheadMultiplier: 1,
		reactionDelayTicks: 3,
		controlNoiseAmplitude: 0.012,
		controlNoiseFrequency: 54,
		collisionSafetyMargin: 1.2,
		overtakeRiskTolerance: 0.5,
		defenseAggression: 0.28,
		recoveryPatienceTicks: 180,
		edgeSafetyMargin: 0.56,
		trajectoryCommitmentTicks: 120,
		stabilitySlipThreshold: 2.1,
		stabilityYawThreshold: 2.3,
		stabilityHeadingThreshold: 1,
		lateralControlGain: 0.115,
		racingLineBias: 0,
		curvatureFeedForwardGain: 0.12,
		attackDistance: 15,
		minimumPassSpeedAdvantage: 0.6,
		passRiskLimit: 0.58,
		overtakePrepareTicks: 12,
		laneChangeSeconds: 0.9,
		passClearance: 3,
		passConfirmTicks: 15,
		defenseCooldownTicks: 180,
	},
	hard: {
		id: 'hard',
		label: 'Hard',
		targetSpeedMultiplier: 0.94,
		lateralAccelerationLimit: 28,
		brakingSafetyMargin: 1.06,
		throttleAggression: 0.96,
		steeringGain: 1.08,
		steeringRateLimit: 3.9,
		lookAheadMultiplier: 1.25,
		reactionDelayTicks: 1,
		controlNoiseAmplitude: 0.005,
		controlNoiseFrequency: 60,
		collisionSafetyMargin: 1.02,
		overtakeRiskTolerance: 0.72,
		defenseAggression: 0.48,
		recoveryPatienceTicks: 160,
		edgeSafetyMargin: 0.44,
		trajectoryCommitmentTicks: 100,
		stabilitySlipThreshold: 2.8,
		stabilityYawThreshold: 3.2,
		stabilityHeadingThreshold: 1.15,
		lateralControlGain: 0.105,
		racingLineBias: 0.8,
		curvatureFeedForwardGain: 0.12,
		attackDistance: 17,
		minimumPassSpeedAdvantage: 0.35,
		passRiskLimit: 0.66,
		overtakePrepareTicks: 6,
		laneChangeSeconds: 0.75,
		passClearance: 3,
		passConfirmTicks: 15,
		defenseCooldownTicks: 180,
	},
	expert: {
		id: 'expert',
		label: 'Expert',
		targetSpeedMultiplier: 1,
		lateralAccelerationLimit: 80,
		brakingSafetyMargin: 1,
		throttleAggression: 1,
		steeringGain: 1.14,
		steeringRateLimit: 4.4,
		lookAheadMultiplier: 1.6,
		reactionDelayTicks: 0,
		controlNoiseAmplitude: 0,
		controlNoiseFrequency: 60,
		collisionSafetyMargin: 0.92,
		overtakeRiskTolerance: 0.88,
		defenseAggression: 0.62,
		recoveryPatienceTicks: 145,
		edgeSafetyMargin: 0.38,
		trajectoryCommitmentTicks: 90,
		stabilitySlipThreshold: 100,
		stabilityYawThreshold: 100,
		stabilityHeadingThreshold: 100,
		lateralControlGain: 0.105,
		racingLineBias: 1.4,
		curvatureFeedForwardGain: 0.12,
		attackDistance: 19,
		minimumPassSpeedAdvantage: 0.2,
		passRiskLimit: 0.72,
		overtakePrepareTicks: 2,
		laneChangeSeconds: 0.6,
		passClearance: 3,
		passConfirmTicks: 15,
		defenseCooldownTicks: 180,
	},
};

/**
 * Control-era recovery / contact defaults matching pre-experiment hardcoded behavior.
 * @param {string} id
 * @param {number} patience
 * @param {number} passRiskLimit
 * @param {number} passMaxTicks
 */
function withControlRacecraft( id, patience, passRiskLimit, passMaxTicks ) {
	return {
		recoveryWrongWayTicks: 75,
		recoveryNoProgressTicks: patience,
		recoveryCollisionStallTicks: Math.max( 45, Math.floor( patience * 0.5 ) ),
		recoveryOffTrackTicks: 70,
		recoverySuspectedMaxTicks: 12,
		recoveryAssessMaxTicks: 24,
		recoveryReverseMaxTicks: 72,
		recoveryRealignMaxTicks: 120,
		recoveryReturnMaxTicks: 150,
		recoveryCooldownTicks: 150,
		recoveryDetectorCooldownTicks: 0,
		recoveryReturnThrottle: 0.48,
		recoveryForceReturnThrottle: false,
		recoveryEarlyExit: false,
		recoverySkipLongBrakeWhenWrongWaySlow: false,
		recoveryReverseBrake: 0.58,
		recoveryReverseMinTicks: 72,
		recoveryReverseMinDistance: Number.POSITIVE_INFINITY,
		recoveryReverseHeadingImprove: Number.POSITIVE_INFINITY,
		recoveryRealignStableTicks: 20,
		recoveryRealignHeadingDot: 0.42,
		recoveryRealignLateralFactor: 0.92,
		recoveryReturnStableTicks: 30,
		recoveryReturnHeadingDot: 0.72,
		recoveryReturnLateralFactor: 0.6,
		recoverySignedHeadingSteer: false,
		recoveryImmediateNormalOnStable: false,
		recoveryLocalWrongWay: false,
		recoveryHealthyEarlyExit: true,
		recoveryHealthyExitTicks: 12,
		recoveryHealthyExitHeadingDot: 0.7,
		recoveryHealthyExitSpeed: 0.75,
		stationaryBypassEnabled: true,
		bypassStationaryConfirmTicks: id === 'easy' ? 12
			: id === 'hard' ? 6
				: id === 'expert' ? 4
					: 9,
		bypassDetectClearance: id === 'easy' ? 0.5
			: id === 'hard' ? 0.32
				: id === 'expert' ? 0.28
					: 0.4,
		bypassTargetClearance: id === 'easy' ? 0.45
			: id === 'hard' ? 0.34
				: id === 'expert' ? 0.28
					: 0.4,
		bypassReleaseClearance: id === 'easy' ? 0.35
			: id === 'hard' ? 0.24
				: id === 'expert' ? 0.14
					: 0.3,
		bypassConfirmClearance: id === 'easy' ? 0.4
			: id === 'hard' ? 0.26
				: id === 'expert' ? 0.2
					: 0.32,
		bypassLaneChangeSeconds: id === 'easy' ? 0.9
			: id === 'hard' ? 0.48
				: id === 'expert' ? 0.28
					: 0.65,
		bypassTimeBuffer: id === 'easy' ? 0.4
			: id === 'hard' ? 0.2
				: id === 'expert' ? 0.05
					: 0.28,
		bypassMinApproachSpeed: id === 'easy' ? 3.5
			: id === 'hard' ? 5.8
				: id === 'expert' ? 8.2
					: 5,
		bypassPeerContactEnabled: id === 'hard' || id === 'expert' || id === 'medium',
		bypassPeerContactRiskLimit: id === 'medium' ? 0.68 : 0.78,
		bypassPeerContactClosingMax: 2.5,
		bypassPeerContactWaitTicks: id === 'medium' ? 15 : 0,
		bypassPeerContactBudgetTicks: id === 'medium' ? 12 : 20,
		bypassPeerContactAngleMaxDeg: 15,
		allowControlledContact: false,
		requireCorridorClear: true,
		contactGeometryCandidates: false,
		desiredTouchDepth: 0,
		contactPhysicalSeparationMax: 0,
		contactRiskLimit: passRiskLimit,
		maxClosingSpeed: 0,
		maxPredictedLateralOverlap: 0,
		contactBudgetTicks: 0,
		contactPairCooldownTicks: 1_000_000,
		minEdgeClearanceForContact: 999,
		preferSafePassTimeSlack: 0.35,
		contactSpeedAdvantageCap: 0,
		contactAbortUsesContactRiskLimit: false,
		budgetOnlyDuringPhysicalContact: false,
		passMaxTicks,
		allowPreOverlapSideSwitch: id === 'easy' || id === 'medium',
		sideSwitchMinTimeGain: 0,
		holdCorridorAfterAbort: false,
		trafficStyleEnabled: false,
		racingLineStrategy: 'legacy',
		controlledPressureEnabled: false,
		longitudinalCoastEnabled: false,
		coastEnterSpeedMargin: id === 'easy' ? 0.45
			: id === 'hard' ? 0.3
				: id === 'expert' ? 0.25
					: 0.35,
		coastReaccelSpeedMargin: id === 'easy' ? 0.9
			: id === 'hard' ? 0.7
				: id === 'expert' ? 0.6
					: 0.8,
		coastMinTicks: id === 'easy' ? 10
			: id === 'hard' ? 7
				: id === 'expert' ? 6
					: 8,
		coastMaxTicks: id === 'easy' ? 30
			: id === 'hard' ? 20
				: id === 'expert' ? 18
					: 24,
		coastLeadMargin: id === 'easy' ? 1.5
			: id === 'hard' ? 0.65
				: id === 'expert' ? 0.4
					: 1,
		coastMaxOverspeed: id === 'easy' ? 0.9
			: id === 'hard' ? 1.35
				: id === 'expert' ? 1.6
					: 1.1,
		coastThrottleDecayPerSecond: id === 'easy' ? 10
			: id === 'hard' ? 14
				: id === 'expert' ? 16
					: 12,
		coastMinSpeed: 3,
		// Softer than race grip so Expert still lifts before corners whose
		// grip-limited speed sits above what the truck actually reaches.
		coastLateralAccelerationScale: id === 'expert' ? 0.5
			: id === 'hard' ? 0.9
				: 1,
		coastExitAtMinTicks: id === 'expert',
	};
}

for ( const profile of Object.values( PROFILE_DATA ) ) {
	Object.assign( profile, withControlRacecraft(
		profile.id,
		profile.recoveryPatienceTicks,
		profile.passRiskLimit,
		profile.id === 'medium' ? 180 : 720,
	) );
	Object.freeze( profile );
}

export const BOT_DIFFICULTIES = Object.freeze( Object.keys( PROFILE_DATA ) );
/** @type {Readonly<Record<string, BotDifficultyProfile>>} */
export const BOT_DIFFICULTY_PROFILES = Object.freeze( PROFILE_DATA );
export const DEFAULT_BOT_DIFFICULTY = 'medium';

/**
 * @param {unknown} value
 * @returns {'easy' | 'medium' | 'hard' | 'expert'}
 */
export function normalizeBotDifficulty( value ) {
	const id = typeof value === 'string' ? value.toLowerCase() : '';
	return /** @type {'easy' | 'medium' | 'hard' | 'expert'} */ (
		Object.hasOwn( PROFILE_DATA, id ) ? id : DEFAULT_BOT_DIFFICULTY
	);
}

/**
 * @param {unknown} value
 */
export function getBotDifficultyProfile( value ) {
	return PROFILE_DATA[ normalizeBotDifficulty( value ) ];
}
