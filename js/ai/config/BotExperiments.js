/**
 * Test-only racecraft experiment presets.
 * Active solely under `?test=1&botExperiment=<id>`. Production / missing param → `control`.
 *
 * Legacy aliases (recovery-a/b, contact-soft/balanced, combined-final) remain for URL
 * reproduction but are not selection targets for bots.4+.
 */

import { getBotDifficultyProfile, normalizeBotDifficulty } from './BotDifficultyProfiles.js';

/** @typedef {string} BotExperimentId */

export const BOT_EXPERIMENT_IDS = Object.freeze( [
	'control',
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
 * Params match the profile table; production `control` keeps coast disabled until promote.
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

/**
 * @param {BotExperimentId} experimentId
 * @param {string} difficultyId
 */
export function getExperimentOverlay( experimentId, difficultyId ) {
	const difficulty = normalizeBotDifficulty( difficultyId );
	if ( difficulty === 'easy' || experimentId === 'control' ) return {};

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
		experimentId: base.id === 'easy' ? DEFAULT_BOT_EXPERIMENT : experimentId,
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
