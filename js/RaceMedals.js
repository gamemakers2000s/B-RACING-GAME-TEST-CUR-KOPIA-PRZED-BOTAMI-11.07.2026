/** @typedef {'easy' | 'medium' | 'hard' | 'expert'} RaceMedalDifficulty */

/** @type {readonly RaceMedalDifficulty[]} */
export const RACE_MEDAL_ORDER = Object.freeze( [ 'easy', 'medium', 'hard', 'expert' ] );

export const RACE_MEDAL_TRACKS = Object.freeze( [
	'default',
	'default1',
	'default2',
	'sprint-straight',
] );

const RACE_MEDAL_TRACK_SET = new Set( RACE_MEDAL_TRACKS );
const RACE_LAPS = new Set( [ 2, 3, 5 ] );

/**
 * @returns {{ v: 1, wins: Record<RaceMedalDifficulty, boolean> }}
 */
export function emptyRaceMedals() {
	return {
		v: 1,
		wins: {
			easy: false,
			medium: false,
			hard: false,
			expert: false,
		},
	};
}

/**
 * @param {unknown} difficulty
 * @returns {difficulty is RaceMedalDifficulty}
 */
export function isRaceMedalDifficulty( difficulty ) {
	return typeof difficulty === 'string'
		&& RACE_MEDAL_ORDER.includes( /** @type {RaceMedalDifficulty} */ ( difficulty ) );
}

/**
 * @param {string} storageNamespace
 * @param {string} trackId
 */
export function raceMedalStorageKey( storageNamespace, trackId ) {
	return `${ storageNamespace || 'racing.' }raceMedals.v1.${ String( trackId || 'default' ) }`;
}

/**
 * @param {unknown} raw
 * @returns {{ v: 1, wins: Record<RaceMedalDifficulty, boolean> }}
 */
export function normalizeRaceMedals( raw ) {
	if ( ! raw || typeof raw !== 'object' || /** @type {{ v?: unknown }} */ ( raw ).v !== 1 ) {
		return emptyRaceMedals();
	}
	const wins = /** @type {{ wins?: Record<string, unknown> }} */ ( raw ).wins;
	const state = emptyRaceMedals();
	if ( ! wins || typeof wins !== 'object' ) return state;
	for ( const difficulty of RACE_MEDAL_ORDER ) {
		state.wins[ difficulty ] = wins[ difficulty ] === true;
	}
	return state;
}

/**
 * @param {string} trackId
 * @param {{
 *   storage?: { getItem(key: string): string | null } | null,
 *   storageNamespace?: string,
 * }} [options]
 */
export function readRaceMedals( trackId, options = {} ) {
	if ( ! RACE_MEDAL_TRACK_SET.has( String( trackId ) ) ) return null;
	const storage = options.storage ?? getDefaultStorage();
	if ( ! storage ) return emptyRaceMedals();
	try {
		const raw = storage.getItem(
			raceMedalStorageKey( options.storageNamespace ?? 'racing.', trackId ),
		);
		return raw ? normalizeRaceMedals( JSON.parse( raw ) ) : emptyRaceMedals();
	} catch {
		return emptyRaceMedals();
	}
}

/**
 * @param {string} trackId
 * @param {unknown} difficulty
 * @param {{
 *   storage?: {
 *     getItem(key: string): string | null,
 *     setItem(key: string, value: string): void,
 *   } | null,
 *   storageNamespace?: string,
 * }} [options]
 * @returns {{
 *   earned: boolean,
 *   difficulty: RaceMedalDifficulty | null,
 *   state: { v: 1, wins: Record<RaceMedalDifficulty, boolean> } | null,
 * }}
 */
export function recordRaceWin( trackId, difficulty, options = {} ) {
	if ( ! RACE_MEDAL_TRACK_SET.has( String( trackId ) ) || ! isRaceMedalDifficulty( difficulty ) ) {
		return { earned: false, difficulty: null, state: null };
	}
	const storage = options.storage ?? getDefaultStorage();
	const state = readRaceMedals( trackId, {
		storage,
		storageNamespace: options.storageNamespace,
	} ) ?? emptyRaceMedals();
	const earned = ! state.wins[ difficulty ];
	if ( ! earned ) return { earned: false, difficulty, state };

	state.wins[ difficulty ] = true;
	try {
		storage?.setItem(
			raceMedalStorageKey( options.storageNamespace ?? 'racing.', trackId ),
			JSON.stringify( state ),
		);
	} catch { /* Keep the returned in-memory state when storage is unavailable. */ }
	return { earned: true, difficulty, state };
}

/**
 * Race medal qualification stays independent from standings persistence.
 * A harder win does not unlock easier difficulties.
 *
 * @param {{
 *   trackId: string,
 *   difficulty: unknown,
 *   opponents: unknown,
 *   laps: unknown,
 *   sprint?: boolean,
 *   playerPosition: unknown,
 * }} result
 */
export function isRaceMedalWin( result ) {
	return RACE_MEDAL_TRACK_SET.has( String( result.trackId ) )
		&& isRaceMedalDifficulty( result.difficulty )
		&& Number.isInteger( Number( result.opponents ) )
		&& Number( result.opponents ) >= 1
		&& ( result.sprint === true || RACE_LAPS.has( Number( result.laps ) ) )
		&& Number( result.playerPosition ) === 1;
}

function getDefaultStorage() {
	try {
		return typeof window !== 'undefined' ? window.localStorage : null;
	} catch {
		return null;
	}
}
