import { normalizeBotSeed, normalizeOpponentCount } from '../ai/config/BotConfig.js';
import { normalizeBotDifficulty } from '../ai/config/BotDifficultyProfiles.js';
import { normalizeBotExperiment } from '../ai/config/BotExperiments.js';
import {
	DEFAULT_GAME_MODE,
	DEFAULT_RACE_LAPS,
	normalizeGameMode,
	normalizeRaceLaps,
} from '../race/GameMode.js';

/**
 * Parse runtime configuration from URL search params and Vite env.
 * @param {URLSearchParams} search
 * @param {ImportMetaEnv} env
 */
export function parseRuntimeMode( search, env = import.meta.env ) {
	const test = search.get( 'test' ) === '1';
	const debug = search.get( 'debug' ) === '1';
	const mute = search.get( 'mute' ) === '1' || test;
	const seedRaw = search.get( 'seed' );
	const seed = seedRaw !== null && seedRaw !== '' ? Number( seedRaw ) : 12345;
	const quality = search.get( 'quality' ) || 'default';
	const map = search.get( 'map' );
	const track = search.get( 'track' );
	const trackLayout = search.get( 'trackLayout' ) === 'point-to-point'
		? 'point-to-point'
		: 'circuit';
	const touchUi = search.get( 'touch' ) === '1' || ! test;
	const opponentsRaw = search.get( 'opponents' );
	const botDifficultyRaw = search.get( 'botDifficulty' );
	const botSeedRaw = search.get( 'botSeed' );
	const botExperimentRaw = search.get( 'botExperiment' );
	const gameModeRaw = search.get( 'mode' );
	const raceLapsRaw = search.get( 'laps' );
	const campaignSlotRaw = search.get( 'campaignSlot' );
	const campaignIdRaw = search.get( 'campaignId' );
	const campaignRoundRaw = search.get( 'campaignRound' );
	const campaignRequested = campaignSlotRaw !== null || campaignIdRaw !== null || campaignRoundRaw !== null;
	const campaignSlot = /^[1-3]$/.test( campaignSlotRaw ?? '' ) ? Number( campaignSlotRaw ) : null;
	const campaignId = campaignIdRaw?.trim() || null;
	const campaignRound = /^(0|[1-9]\d*)$/.test( campaignRoundRaw ?? '' ) ? Number( campaignRoundRaw ) : null;
	const opponents = normalizeOpponentCount( opponentsRaw, 0 );
	const botDifficulty = normalizeBotDifficulty( botDifficultyRaw );
	const botSeed = normalizeBotSeed( botSeedRaw, Number.isFinite( seed ) ? seed : 12345 );
	const isDev = Boolean( env?.DEV );
	const isProd = Boolean( env?.PROD );
	// Dev preview: apply botExperiment without ?test=1 so RAF + audio stay on.
	const experimentPreview = isDev && ! test && botExperimentRaw !== null;
	const botExperiment = normalizeBotExperiment( botExperimentRaw, {
		testMode: test || experimentPreview,
	} );
	const botDebug = search.get( 'botDebug' ) === '1';
	const gameMode = normalizeGameMode( gameModeRaw, DEFAULT_GAME_MODE );
	const raceLaps = normalizeRaceLaps( raceLapsRaw, DEFAULT_RACE_LAPS );

	const enableDebugApi = isDev || test || debug;
	const enableAudio = ! mute && ! test;
	const fixedStep = 1 / 60;
	const storageNamespace = test ? 'racing.test.' : 'racing.';

	/** Stable id for best-lap / ghost / splits storage. */
	const trackId = track || map || 'default';

	const botConfig = Object.freeze( {
		opponents,
		difficulty: botDifficulty,
		seed: botSeed,
		debug: botDebug,
		collisions: true,
		experiment: botExperiment,
		testMode: test || experimentPreview,
	} );

	return Object.freeze( {
		test,
		debug,
		mute,
		seed: Number.isFinite( seed ) ? ( seed | 0 ) : 12345,
		quality,
		map,
		track,
		trackLayout,
		trackId,
		touchUi,
		isDev,
		isProd,
		enableDebugApi,
		enableAudio,
		fixedStep,
		storageNamespace,
		mode: test ? 'test' : ( debug ? 'debug' : 'normal' ),
		opponents,
		opponentsExplicit: opponentsRaw !== null,
		botsEnabled: opponents > 0,
		botDifficulty,
		botDifficultyExplicit: botDifficultyRaw !== null,
		botSeed,
		botExperiment,
		botExperimentExplicit: botExperimentRaw !== null,
		experimentPreview,
		botDebug,
		botCollisions: true,
		botConfig,
		gameMode,
		gameModeExplicit: gameModeRaw !== null,
		raceLaps,
		raceLapsExplicit: raceLapsRaw !== null,
		campaignRequested,
		campaignSlot,
		campaignId,
		campaignRound,
	} );
}

export function applyRuntimeDocumentFlags( runtime, doc = document ) {
	if ( runtime.test ) {
		doc.documentElement.setAttribute( 'data-test-mode', 'true' );
	}
}

/**
 * Presentation-only lobby label. Runtime parsing and gameplay mode contracts
 * remain unchanged.
 *
 * @param {string} mode
 * @param {string} [difficulty]
 */
export function formatLobbyModeLabel( mode, difficulty = 'medium' ) {
	if ( mode === 'solo' ) return 'Solo · Time Attack';
	if ( mode === 'quick' ) return 'Quick Race';
	const level = String( difficulty || 'medium' );
	return `Race · ${ level.charAt( 0 ).toUpperCase() + level.slice( 1 ) }`;
}

/**
 * Lobby (race setup) shows at boot only for interactive normal play:
 * never in the deterministic test harness, never for editor draft plays,
 * legacy `?map=` shares, or explicit gameplay deep-links (`mode` / `laps` /
 * `opponents` / `botDifficulty`), which must keep booting straight into the
 * action they describe.
 *
 * @param {ReturnType<typeof parseRuntimeMode> & {campaignContext?: unknown}} runtime
 * @returns {boolean}
 */
export function shouldShowLobbyAtBoot( runtime ) {
	if ( runtime.campaignContext ) return false;
	if ( runtime.campaignRequested ) return true;
	if ( runtime.test ) return false;
	if ( runtime.map ) return false;
	if ( runtime.track === '__draft__' ) return false;
	if ( runtime.gameModeExplicit || runtime.raceLapsExplicit ) return false;
	if ( runtime.opponentsExplicit || runtime.botDifficultyExplicit ) return false;
	return true;
}


export function storageKey( runtime, suffix ) {
	return `${ runtime.storageNamespace }${ suffix }`;
}

/**
 * Build a same-path href that switches track while preserving other query params.
 * Sets `track`, removes legacy `map`.
 *
 * @param {string} trackId
 * @param {{ search?: string, pathname?: string, href?: string } | URLSearchParams | string} [locationOrSearch]
 * @returns {string}
 */
export function buildTrackHref( trackId, locationOrSearch = typeof window !== 'undefined' ? window.location : '' ) {
	const id = String( trackId || 'default' );
	let pathname = '/';
	/** @type {URLSearchParams} */
	let params;

	if ( typeof locationOrSearch === 'string' ) {
		if ( locationOrSearch.startsWith( '?' ) || ( ! locationOrSearch.includes( '/' ) && locationOrSearch.includes( '=' ) ) ) {
			params = new URLSearchParams( locationOrSearch.startsWith( '?' ) ? locationOrSearch.slice( 1 ) : locationOrSearch );
		} else if ( locationOrSearch ) {
			try {
				const url = new URL( locationOrSearch, 'http://local.invalid' );
				pathname = url.pathname;
				params = url.searchParams;
			} catch {
				params = new URLSearchParams();
			}
		} else {
			params = new URLSearchParams();
		}
	} else if ( locationOrSearch instanceof URLSearchParams ) {
		params = new URLSearchParams( locationOrSearch );
	} else if ( locationOrSearch && typeof locationOrSearch === 'object' ) {
		pathname = locationOrSearch.pathname || '/';
		params = new URLSearchParams( locationOrSearch.search || '' );
	} else {
		params = new URLSearchParams();
	}

	params.set( 'track', id );
	params.delete( 'map' );
	params.delete( 'trackLayout' );
	const qs = params.toString();
	return qs ? `${ pathname }?${ qs }` : `${ pathname }?track=${ encodeURIComponent( id ) }`;
}
