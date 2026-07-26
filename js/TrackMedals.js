/**
 * @typedef {'bronze' | 'silver' | 'gold' | 'author'} MedalId
 */

/**
 * @typedef {{
 *   author: number,
 *   gold: number,
 *   silver: number,
 *   bronze: number,
 * }} TrackTargets
 */

/** @type {readonly MedalId[]} */
export const MEDAL_ORDER = Object.freeze( [ 'bronze', 'silver', 'gold', 'author' ] );

/** @type {TrackTargets} */
export const DEFAULT_TARGETS = Object.freeze( {
	author: 8.5,
	gold: 10,
	silver: 11,
	bronze: 12,
} );

/** @type {Readonly<Record<string, TrackTargets>>} */
const TRACK_TARGETS = Object.freeze( {
	default: DEFAULT_TARGETS,
	default1: Object.freeze( {
		author: 13.6,
		gold: 16,
		silver: 17.6,
		bronze: 19.2,
	} ),
	default2: Object.freeze( {
		author: 16.5,
		gold: 19.5,
		silver: 21.5,
		bronze: 23.5,
	} ),
	'sprint-straight': Object.freeze( {
		author: 4.6,
		gold: 5.5,
		silver: 6,
		bronze: 6.5,
	} ),
} );

/**
 * @param {string | null | undefined} trackId
 * @returns {TrackTargets | null}
 */
export function getTrackTargets( trackId ) {
	const id = trackId || 'default';
	return TRACK_TARGETS[ id ] ?? null;
}

/**
 * Highest medal earned for `time` (strict less-than thresholds).
 * @param {number | null | undefined} time
 * @param {TrackTargets | null | undefined} targets
 * @returns {MedalId | null}
 */
export function medalForTime( time, targets ) {
	if ( ! targets || ! Number.isFinite( time ) || /** @type {number} */ ( time ) < 0 ) {
		return null;
	}

	const t = /** @type {number} */ ( time );
	if ( t < targets.author ) return 'author';
	if ( t < targets.gold ) return 'gold';
	if ( t < targets.silver ) return 'silver';
	if ( t < targets.bronze ) return 'bronze';
	return null;
}

/**
 * @param {MedalId | null | undefined} medal
 * @returns {number} rank index, or -1 when none
 */
export function medalRank( medal ) {
	if ( ! medal ) return -1;
	return MEDAL_ORDER.indexOf( medal );
}

/**
 * @param {MedalId | null | undefined} next
 * @param {MedalId | null | undefined} prev
 * @returns {boolean}
 */
export function isMedalUpgrade( next, prev ) {
	return medalRank( next ) > medalRank( prev );
}

/**
 * Medals newly unlocked when going from `prev` to `next`, weakest → strongest.
 * @param {MedalId | null | undefined} next
 * @param {MedalId | null | undefined} prev
 * @returns {MedalId[]}
 */
export function newlyUnlockedMedals( next, prev ) {
	const nextRank = medalRank( next );
	const prevRank = medalRank( prev );
	if ( nextRank <= prevRank ) return [];
	return MEDAL_ORDER.slice( prevRank + 1, nextRank + 1 );
}
