/** @typedef {'solo' | 'race'} GameModeId */

export const GAME_MODES = Object.freeze( {
	SOLO: /** @type {GameModeId} */ ( 'solo' ),
	RACE: /** @type {GameModeId} */ ( 'race' ),
} );

export const DEFAULT_GAME_MODE = GAME_MODES.SOLO;
export const DEFAULT_RACE_LAPS = 3;
export const RACE_LAP_OPTIONS = Object.freeze( [ 2, 3, 5 ] );
export const DEFAULT_RACE_OPPONENTS = 3;

/**
 * @param {unknown} value
 * @param {GameModeId} [fallback]
 * @returns {GameModeId}
 */
export function normalizeGameMode( value, fallback = DEFAULT_GAME_MODE ) {
	const raw = String( value ?? '' ).trim().toLowerCase();
	if ( raw === GAME_MODES.SOLO || raw === GAME_MODES.RACE ) return raw;
	return fallback;
}

/**
 * Allowed race lengths: 2, 3, 5 (and 1 for short e2e/smoke via URL).
 * @param {unknown} value
 * @param {number} [fallback]
 * @returns {number}
 */
export function normalizeRaceLaps( value, fallback = DEFAULT_RACE_LAPS ) {
	if ( value === null || value === undefined || value === '' ) return fallback;
	const n = Number( value );
	if ( ! Number.isInteger( n ) ) return fallback;
	if ( n === 1 || RACE_LAP_OPTIONS.includes( n ) ) return n;
	if ( n >= 2 && n <= 5 ) return n;
	return fallback;
}

/**
 * @param {GameModeId} mode
 * @param {number} opponents
 * @returns {number}
 */
export function resolveOpponentsForMode( mode, opponents ) {
	if ( mode === GAME_MODES.SOLO ) return 0;
	const count = Number( opponents );
	if ( ! Number.isInteger( count ) || count < 1 ) return DEFAULT_RACE_OPPONENTS;
	return count;
}
