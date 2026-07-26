/**
 * Racecraft profile overlays.
 * Production / missing param resolves to `control`, whose official profile is
 * Difficulty v2. Other experiment ids remain test-only.
 *
 * Legacy aliases (recovery-a/b, contact-soft/balanced, combined-final) remain for URL
 * reproduction but are not selection targets for bots.4+.
 */

import { getBotDifficultyProfile, normalizeBotDifficulty } from './BotDifficultyProfiles.js';

/** @typedef {string} BotExperimentId */

export const BOT_EXPERIMENT_IDS = Object.freeze( [
	'control',
	'difficulty-v2',
	'coast-natural',
	'recovery-maneuver',
	'recovery-detector',
	'recovery-combined',
	'contact-geometry-only',
	'flow-timeout-only',
	'flow-switch-only',
	'flow-hold-only',
	'traffic-styles-only',
	'contact-candidate-a',
	// Deprecated aliases (bots.3 reproduction)
	'recovery-a',
	'recovery-b',
	'contact-soft',
	'contact-balanced',
	'combined-final',
] );

export const DEPRECATED_BOT_EXPERIMENTS = Object.freeze( [
	'recovery-a',
	'recovery-b',
	'contact-soft',
	'contact-balanced',
	'combined-final',
] );

export const DEFAULT_BOT_EXPERIMENT = 'control';

/**
 * @param {unknown} value
 * @param {{ testMode?: boolean }} [options]
 * @returns {BotExperimentId}
 */
export function normalizeBotExperiment( value, options = {} ) {
	if ( ! options.testMode ) return DEFAULT_BOT_EXPERIMENT;
	const id = typeof value === 'string' ? value.toLowerCase().trim() : '';
	return BOT_EXPERIMENT_IDS.includes( id ) ? id : DEFAULT_BOT_EXPERIMENT;
}

/**
 * @param {'medium' | 'hard' | 'expert'} difficulty
 * @param {[number, number, number]} triple
 */
function pick( difficulty, triple ) {
	if ( difficulty === 'hard' ) return triple[ 1 ];
	if ( difficulty === 'expert' ) return triple[ 2 ];
	return triple[ 0 ];
}

/**
 * Faster recovery maneuver with control-era detection thresholds.
 * @param {'medium' | 'hard' | 'expert'} difficulty
 */
function recoveryManeuverOverlay( difficulty ) {
	return {
		recoverySuspectedMaxTicks: pick( difficulty, [ 8, 6, 4 ] ),
		recoveryAssessMaxTicks: pick( difficulty, [ 12, 9, 6 ] ),
		recoveryReverseMaxTicks: 48,
		recoveryRealignMaxTicks: pick( difficulty, [ 72, 60, 54 ] ),
		recoveryReturnMaxTicks: pick( difficulty, [ 75, 66, 60 ] ),
		recoveryCooldownTicks: 0,
		recoveryReturnThrottle: 0.55,
		recoveryForceReturnThrottle: true,
		recoveryEarlyExit: true,
		recoverySkipLongBrakeWhenWrongWaySlow: true,
		recoveryReverseBrake: 0.85,
		recoveryReverseMinTicks: 8,
		recoveryReverseMinDistance: 1,
		recoveryReverseHeadingImprove: 0.25,
		recoveryRealignStableTicks: 8,
		recoveryRealignHeadingDot: 0.65,
		recoveryReturnStableTicks: 12,
		recoveryReturnHeadingDot: 0.8,
		recoveryReturnLateralFactor: 0.45,
		recoverySignedHeadingSteer: true,
		recoveryImmediateNormalOnStable: true,
		recoveryLocalWrongWay: false,
	};
}

/**
 * Local wrong-way detector + hysteresis; control-era maneuver timings unchanged.
 * @param {'medium' | 'hard' | 'expert'} difficulty
 */
function recoveryDetectorOverlay( difficulty ) {
	return {
		recoveryLocalWrongWay: true,
		recoveryWrongWayTicks: pick( difficulty, [ 24, 18, 12 ] ),
		recoveryWrongWayArmHeading: - 0.65,
		recoveryWrongWayProgressMax: 0.005,
		recoveryWrongWayClearTicks: 30,
		// Detector arm/cooldown only — leave FSM timings on control defaults.
		recoveryDetectorCooldownTicks: pick( difficulty, [ 60, 45, 30 ] ),
	};
}

/**
 * @param {'medium' | 'hard' | 'expert'} difficulty
 */
function contactGeometryOverlay( difficulty ) {
	return {
		allowControlledContact: true,
		requireCorridorClear: false,
		contactGeometryCandidates: true,
		desiredTouchDepth: pick( difficulty, [ 0.02, 0.04, 0.06 ] ),
		contactPhysicalSeparationMax: 0.08,
		contactRiskLimit: pick( difficulty, [ 0.7, 0.82, 0.9 ] ),
		maxClosingSpeed: pick( difficulty, [ 1.5, 2.25, 2.75 ] ),
		contactBudgetTicks: pick( difficulty, [ 12, 18, 24 ] ),
		contactPairCooldownTicks: pick( difficulty, [ 120, 90, 75 ] ),
		minEdgeClearanceForContact: pick( difficulty, [ 0.55, 0.45, 0.4 ] ),
		preferSafePassTimeSlack: 0.35,
		contactSpeedAdvantageCap: pick( difficulty, [ 1.25, 1.75, 2.25 ] ),
		contactAbortUsesContactRiskLimit: true,
		budgetOnlyDuringPhysicalContact: true,
		// Isolate geometry: no flow/style changes
		passMaxTicks: difficulty === 'medium' ? 180 : 720,
		allowPreOverlapSideSwitch: difficulty === 'medium',
		sideSwitchMinTimeGain: 0,
		holdCorridorAfterAbort: false,
		trafficStyleEnabled: false,
	};
}

/**
 * Natural lift-and-coast before real speed limits (bots.7).
 * Params remain available for historical experiment reproduction. Official
 * `control` includes the promoted Difficulty v2 coast configuration.
 * @param {'medium' | 'hard' | 'expert'} difficulty
 */
function coastNaturalOverlay( difficulty ) {
	return {
		longitudinalCoastEnabled: true,
		coastEnterSpeedMargin: pick( difficulty, [ 0.35, 0.3, 0.25 ] ),
		coastReaccelSpeedMargin: pick( difficulty, [ 0.8, 0.7, 0.6 ] ),
		coastMinTicks: pick( difficulty, [ 8, 7, 6 ] ),
		coastMaxTicks: pick( difficulty, [ 24, 20, 18 ] ),
		coastLeadMargin: pick( difficulty, [ 1, 0.65, 0.4 ] ),
		coastMaxOverspeed: pick( difficulty, [ 1.1, 1.35, 1.6 ] ),
		coastThrottleDecayPerSecond: pick( difficulty, [ 12, 14, 16 ] ),
		coastMinSpeed: 3,
		coastLateralAccelerationScale: pick( difficulty, [ 1, 0.9, 0.5 ] ),
		coastExitAtMinTicks: difficulty === 'expert',
	};
}

export const DIFFICULTY_V2_SOURCE_BY_LEVEL = Object.freeze( {
	easy: 'medium',
	medium: 'hard',
	hard: 'expert',
	expert: 'expert',
} );

const DIFFICULTY_V2_LABELS = Object.freeze( {
	easy: 'Easy',
	medium: 'Medium',
	hard: 'Hard',
	expert: 'Expert',
} );

/**
 * Complete source-profile copy for the official Difficulty v2 hierarchy.
 * Values are deliberately resolved from the legacy base profile before
 * changing the public id, so no behavior is accidentally re-derived from the
 * shifted difficulty name. The `difficulty-v2` id remains a compatibility
 * alias for benchmark and replay URLs created before promotion.
 * @param {'easy'|'medium'|'hard'|'expert'} difficulty
 */
function difficultyV2Overlay( difficulty ) {
	const sourceId = DIFFICULTY_V2_SOURCE_BY_LEVEL[ difficulty ];
	const source = getBotDifficultyProfile( sourceId );
	const common = {
		...source,
		id: difficulty,
		label: DIFFICULTY_V2_LABELS[ difficulty ],
		longitudinalCoastEnabled: true,
		racingLineStrategy: 'legacy',
		controlledPressureEnabled: false,
		coastMinTicks: Math.max( 7, source.coastMinTicks ?? 7 ),
	};
	if ( difficulty !== 'expert' ) return common;

	return {
		...common,
		// Final, deterministic Expert candidate. These are profile constants,
		// never runtime auto-tuning and never keyed to a particular map.
		steeringGain: 1.1,
		headingControlGain: 1.32,
		steeringRateLimit: 10,
		lookAheadMultiplier: 1.8,
		lateralControlGain: 0.08,
		curvatureFeedForwardGain: 0.08,
		throttleResponsePerSecond: 60,
		racingLineBias: 2.3,
		edgeSafetyMargin: 0.38,
		racingLineOutsideScale: 0,
		racingLineStrategy: 'apex',
		racingLineCurvatureThreshold: 0.025,
		racingLineWindowBehind: 6,
		racingLineWindowAhead: 14,
		racingLineSampleSpacing: 1,
		racingLineCompoundGap: 5,
		racingLineSwitchbackGap: 2.5,
		racingLineEntryBlendStart: 2.5,
		racingLineEntryBlendEnd: 6,
		racingLineExitBlendStart: 2.5,
		racingLineExitBlendEnd: 6,
		racingLineOffsetRate: 6.5,
		controlledPressureEnabled: true,
		pressureFallbackDelayTicks: 12,
		allowControlledContact: true,
		requireCorridorClear: false,
		contactGeometryCandidates: true,
		desiredTouchDepth: 0.06,
		contactPhysicalSeparationMax: 0.08,
		contactRiskLimit: 0.9,
		maxClosingSpeed: 2.75,
		contactBudgetTicks: 24,
		contactPairCooldownTicks: 75,
		minEdgeClearanceForContact: 0.4,
		preferSafePassTimeSlack: 0.35,
		contactSpeedAdvantageCap: 2.25,
		contactAbortUsesContactRiskLimit: true,
		budgetOnlyDuringPhysicalContact: true,
		passMaxTicks: 720,
		allowPreOverlapSideSwitch: false,
		sideSwitchMinTimeGain: 0,
		holdCorridorAfterAbort: true,
		holdCommittedPassOnStall: true,
		coastEnterSpeedMargin: 0.25,
		coastReaccelSpeedMargin: 0.6,
		coastMinTicks: 7,
		coastMaxTicks: 18,
		coastCooldownTicks: 30,
		coastLeadMargin: 1.25,
		coastTimeLeadSeconds: 0,
		coastMaxOverspeed: 1.6,
		coastThrottleDecayPerSecond: 16,
		coastMinSpeed: 3,
		coastLateralAccelerationScale: 0.6,
		coastExitAtMinTicks: true,
	};
}

/**
 * @param {BotExperimentId} experimentId
 * @param {string} difficultyId
 */
export function getExperimentOverlay( experimentId, difficultyId ) {
	const difficulty = normalizeBotDifficulty( difficultyId );
	if ( experimentId === 'control' ) return difficultyV2Overlay( difficulty );
	if ( experimentId === 'difficulty-v2' ) return difficultyV2Overlay( difficulty );
	if ( difficulty === 'easy' ) return {};

	const d = /** @type {'medium' | 'hard' | 'expert'} */ ( difficulty );
	switch ( experimentId ) {
		case 'coast-natural':
			return coastNaturalOverlay( d );
		case 'recovery-maneuver':
			return recoveryManeuverOverlay( d );
		case 'recovery-detector':
			return recoveryDetectorOverlay( d );
		case 'recovery-combined':
			return {
				...recoveryDetectorOverlay( d ),
				...recoveryManeuverOverlay( d ),
				recoveryLocalWrongWay: true,
			};
		case 'contact-geometry-only':
			return contactGeometryOverlay( d );
		case 'flow-timeout-only':
			return {
				passMaxTicks: d === 'medium' ? 180 : 240,
			};
		case 'flow-switch-only':
			return {
				allowPreOverlapSideSwitch: true,
				sideSwitchMinTimeGain: 0.35,
			};
		case 'flow-hold-only':
			return {
				holdCorridorAfterAbort: true,
			};
		case 'traffic-styles-only':
			return {
				trafficStyleEnabled: true,
			};
		case 'contact-candidate-a':
			// Placeholder: filled after factor winners are known.
			return contactGeometryOverlay( d );
		// Deprecated bots.3 aliases
		case 'recovery-a':
		case 'recovery-b':
			return recoveryManeuverOverlay( d );
		case 'contact-soft':
		case 'contact-balanced':
		case 'combined-final':
			return contactGeometryOverlay( d );
		default:
			return {};
	}
}

/**
 * @param {unknown} difficulty
 * @param {unknown} experiment
 * @param {{ testMode?: boolean }} [options]
 */
export function resolveBotProfile( difficulty, experiment = DEFAULT_BOT_EXPERIMENT, options = {} ) {
	const experimentId = normalizeBotExperiment( experiment, options );
	const base = getBotDifficultyProfile( difficulty );
	const overlay = getExperimentOverlay( experimentId, base.id );
	return Object.freeze( {
		...base,
		...overlay,
		experimentId: base.id === 'easy' && experimentId !== 'difficulty-v2'
			? DEFAULT_BOT_EXPERIMENT
			: experimentId,
	} );
}

/**
 * @param {ReturnType<typeof resolveBotProfile>} profile
 */
export function serializeExperimentParams( profile ) {
	const keys = Object.keys( profile ).sort();
	/** @type {Record<string, unknown>} */
	const out = {};
	for ( const key of keys ) out[ key ] = profile[ /** @type {keyof typeof profile} */ ( key ) ];
	return out;
}
