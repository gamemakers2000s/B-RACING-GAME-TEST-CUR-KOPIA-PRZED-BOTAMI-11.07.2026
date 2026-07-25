import { MAX_BOTS, BOT_BUILD_VERSION, BOT_ID_BASE } from './BotConstants.js';
import { normalizeBotDifficulty } from './BotDifficultyProfiles.js';
import { DEFAULT_BOT_EXPERIMENT, normalizeBotExperiment } from './BotExperiments.js';

/**
 * Accept every integer from zero to the production cap. The menu intentionally
 * exposes the common grids (0/1/3/5), while tests and future race presets may
 * request 2 or 4 without changing the contract.
 * @param {unknown} value
 * @param {number} [fallback]
 */
export function normalizeOpponentCount( value, fallback = 0 ) {
	if ( value === null || value === undefined || value === '' ) return fallback;
	const count = Number( value );
	if ( ! Number.isInteger( count ) || count < 0 || count > MAX_BOTS ) return fallback;
	return count;
}

/**
 * @param {unknown} value
 * @param {number} [fallback]
 */
export function normalizeBotSeed( value, fallback = 12345 ) {
	if ( value === null || value === undefined || value === '' ) return fallback | 0;
	const seed = Number( value );
	return Number.isFinite( seed ) ? seed | 0 : fallback | 0;
}

/**
 * Stable 32-bit seed derivation. This does not consume any runtime PRNG state,
 * so adding a bot cannot perturb another driver's noise sequence.
 * @param {number} globalSeed
 * @param {number} botId
 * @param {string | number} raceId
 */
export function deriveBotSeed( globalSeed, botId, raceId ) {
	let hash = 2166136261 >>> 0;
	const feed = ( value ) => {
		hash ^= value & 0xff;
		hash = Math.imul( hash, 16777619 ) >>> 0;
	};
	for ( const value of [ globalSeed | 0, botId | 0 ] ) {
		feed( value );
		feed( value >>> 8 );
		feed( value >>> 16 );
		feed( value >>> 24 );
	}
	const race = String( raceId );
	for ( let i = 0; i < race.length; i ++ ) {
		const code = race.charCodeAt( i );
		feed( code );
		feed( code >>> 8 );
	}
	return hash | 0;
}

/**
 * Deterministic FNV-1a style hash for tactical tie-breaks.
 * @param {number} seed
 * @param {number} botId
 */
export function deriveTrafficStyleHash( seed, botId ) {
	let hash = 2166136261 >>> 0;
	for ( const value of [ seed | 0, botId | 0, 0x71ac ] ) {
		hash ^= value & 0xff;
		hash = Math.imul( hash, 16777619 ) >>> 0;
		hash ^= ( value >>> 8 ) & 0xff;
		hash = Math.imul( hash, 16777619 ) >>> 0;
		hash ^= ( value >>> 16 ) & 0xff;
		hash = Math.imul( hash, 16777619 ) >>> 0;
		hash ^= ( value >>> 24 ) & 0xff;
		hash = Math.imul( hash, 16777619 ) >>> 0;
	}
	return hash >>> 0;
}

/**
 * Style slot for a bot in a five-car grid: each index 0..4 appears once.
 * `styleIndex = (botGridIndex + seedStyleOffset) % 5`
 * @param {number} seed
 * @param {number} botId
 * @param {number} [botGridIndex] 0-based roster index; defaults to botId - BOT_ID_BASE
 */
export function deriveTrafficStyleIndex( seed, botId, botGridIndex = null ) {
	const index = botGridIndex == null ? ( botId - BOT_ID_BASE ) : botGridIndex;
	const seedOffset = deriveTrafficStyleHash( seed, 0 ) % 5;
	return ( ( ( index % 5 ) + 5 ) % 5 + seedOffset ) % 5;
}

/** @deprecated Use deriveTrafficStyleIndex with grid index. */
export function deriveTrafficStyleIndexLegacy( seed, botId ) {
	return deriveTrafficStyleHash( seed, botId ) % 5;
}

function normalizeDifficultyMap( value ) {
	if ( ! value || typeof value !== 'object' || Array.isArray( value ) ) return Object.freeze( {} );
	const normalized = {};
	for ( let index = 0; index < MAX_BOTS; index ++ ) {
		const id = BOT_ID_BASE + index;
		const raw = value[ id ] ?? value[ String( id ) ];
		if ( raw !== undefined ) normalized[ String( id ) ] = normalizeBotDifficulty( raw );
	}
	return Object.freeze( normalized );
}

function normalizeModelMap( value ) {
	if ( ! value || typeof value !== 'object' || Array.isArray( value ) ) return Object.freeze( {} );
	const normalized = {};
	for ( let index = 0; index < MAX_BOTS; index ++ ) {
		const id = BOT_ID_BASE + index;
		const raw = value[ id ] ?? value[ String( id ) ];
		if ( typeof raw === 'string' && raw.length > 0 ) normalized[ String( id ) ] = raw;
	}
	return Object.freeze( normalized );
}

function normalizeSeedMap( value ) {
	if ( ! value || typeof value !== 'object' || Array.isArray( value ) ) return Object.freeze( {} );
	const normalized = {};
	for ( let index = 0; index < MAX_BOTS; index ++ ) {
		const id = BOT_ID_BASE + index;
		const raw = value[ id ] ?? value[ String( id ) ];
		if ( raw !== undefined ) normalized[ String( id ) ] = normalizeBotSeed( raw );
	}
	return Object.freeze( normalized );
}
function normalizeGridOrder( value, opponents ) {
	if ( ! Array.isArray( value ) ) return null;
	const ids = value.map( Number );
	const expected = [ 0, ...Array.from( { length: opponents }, ( _, index ) => BOT_ID_BASE + index ) ];
	if ( ids.length !== expected.length || new Set( ids ).size !== ids.length || expected.some( ( id ) => ! ids.includes( id ) ) ) return null;
	return Object.freeze( ids );
}

export function resolveDifficultyForBot( config, botId ) {
	return normalizeBotDifficulty( config.difficultyByBotId?.[ String( Number( botId ) ) ] ?? config.difficulty );
}

export function resolveSeedForBot( config, botId, raceId ) {
	const stored = config.seedByBotId?.[ String( Number( botId ) ) ];
	return stored === undefined
		? deriveBotSeed( config.seed, Number( botId ), raceId )
		: normalizeBotSeed( stored );
}

export const TRAFFIC_STYLE_LATERAL_BIAS = Object.freeze( [ - 0.2, - 0.1, 0, 0.1, 0.2 ] );
export const TRAFFIC_STYLE_PATIENCE = Object.freeze( [ 0.85, 0.925, 1, 1.075, 1.15 ] );

/**
 * @param {{
 *   opponents?: unknown,
 *   difficulty?: unknown,
 *   seed?: unknown,
 *   debug?: unknown,
 *   experiment?: unknown,
 *   testMode?: boolean,
 *   difficultyByBotId?: unknown,
 *   modelByBotId?: unknown,
 *   seedByBotId?: unknown,
 *   gridOrder?: unknown,
 * }} [value]
 */
export function createBotConfig( value = {} ) {
	const testMode = value.testMode === true;
	const opponents = normalizeOpponentCount( value.opponents );
	return Object.freeze( {
		opponents,
		difficulty: normalizeBotDifficulty( value.difficulty ),
		difficultyByBotId: normalizeDifficultyMap( value.difficultyByBotId ),
		modelByBotId: normalizeModelMap( value.modelByBotId ),
		seedByBotId: normalizeSeedMap( value.seedByBotId ),
		gridOrder: normalizeGridOrder( value.gridOrder, opponents ),
		seed: normalizeBotSeed( value.seed ),
		debug: value.debug === true || value.debug === 1 || value.debug === '1',
		collisions: true,
		experiment: normalizeBotExperiment( value.experiment, { testMode } ),
		testMode,
		buildVersion: BOT_BUILD_VERSION,
	} );
}

export { DEFAULT_BOT_EXPERIMENT };
