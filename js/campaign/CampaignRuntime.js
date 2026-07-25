import { CAMPAIGN_BOT_IDS } from './CampaignConstants.js';
import { CampaignManager } from './CampaignManager.js';
import { CampaignStore } from './CampaignStore.js';

const CAMPAIGN_QUERY_KEYS = Object.freeze( [ 'campaignSlot', 'campaignId', 'campaignRound' ] );
const LEGACY_RACE_QUERY_KEYS = Object.freeze( [
	'map',
	'track',
	'trackLayout',
	'mode',
	'laps',
	'opponents',
	'botDifficulty',
	'botSeed',
	'botExperiment',
] );

function cloneRuntime( runtime, overrides ) {
	return Object.freeze( { ...runtime, ...overrides } );
}

function modelMapForDrivers( drivers ) {
	return Object.freeze( Object.fromEntries( drivers
		.filter( ( driver ) => CAMPAIGN_BOT_IDS.includes( Number( driver.id ) ) )
		.map( ( driver ) => [ String( driver.id ), driver.modelId ] ) ) );
}

/**
 * Resolve campaign URL metadata against the current slot save. Any mismatch is
 * rejected before a track is loaded, so stale and hand-edited links fail closed.
 * @param {ReturnType<typeof import('../app/RuntimeMode.js').parseRuntimeMode>} runtime
 * @param {Storage | null | undefined} storage
 */
export function resolveCampaignRuntime( runtime, storage ) {
	if ( ! runtime.campaignRequested ) {
		return cloneRuntime( runtime, {
			campaignContext: null,
			campaignBootTarget: null,
			campaignError: null,
		} );
	}

	const fail = ( message ) => cloneRuntime( runtime, {
		campaignContext: null,
		campaignBootTarget: 'hub',
		campaignError: message,
	});
	if ( runtime.campaignSlot === null || ! runtime.campaignId || runtime.campaignRound === null ) {
		return fail( 'Campaign link is incomplete or invalid.' );
	}

	const store = new CampaignStore( { storage, namespace: runtime.storageNamespace } );
	const manager = new CampaignManager( { store } );
	const loaded = store.loadSlot( runtime.campaignSlot );
	if ( ! loaded.campaign ) return fail( loaded.error ?? 'Campaign save was not found.' );
	const campaign = loaded.campaign;
	if ( campaign.campaignId !== runtime.campaignId ) return fail( 'Campaign link does not match this save slot.' );
	if ( campaign.status !== 'active' ) return fail( 'Campaign is no longer active.' );
	if ( campaign.currentRoundIndex !== runtime.campaignRound ) return fail( 'Campaign link points to a stale round.' );

	let context;
	try {
		context = manager.startCurrentRound( runtime.campaignSlot );
	} catch ( error ) {
		return fail( error instanceof Error ? error.message : String( error ) );
	}
	if ( context.roundIndex !== runtime.campaignRound ) return fail( 'Campaign round state changed before launch.' );

	const difficultyByBotId = Object.freeze( Object.fromEntries( CAMPAIGN_BOT_IDS.map( ( id ) => [
		String( id ),
		context.difficultyByDriverId[ String( id ) ],
	] ) ) );
	const modelByBotId = modelMapForDrivers( context.drivers );
	const botSeedsById = Object.freeze( { ...context.botSeeds } );
	const campaignContext = Object.freeze( {
		...context,
		difficultyByBotId,
		modelByBotId,
		botSeedsById,
	} );
	const botConfig = Object.freeze( {
		...runtime.botConfig,
		opponents: CAMPAIGN_BOT_IDS.length,
		difficulty: 'medium',
		seed: context.roundSeed,
		difficultyByBotId,
		modelByBotId,
		seedByBotId: botSeedsById,
		gridOrder: Object.freeze( [ ...context.gridOrder ] ),
	} );

	return cloneRuntime( runtime, {
		map: null,
		track: context.trackId,
		trackLayout: context.layout,
		trackId: context.trackId,
		gameMode: 'race',
		gameModeExplicit: true,
		raceLaps: context.laps,
		raceLapsExplicit: true,
		opponents: CAMPAIGN_BOT_IDS.length,
		opponentsExplicit: true,
		botsEnabled: true,
		botDifficulty: 'medium',
		botSeed: context.roundSeed,
		botConfig,
		campaignContext,
		campaignBootTarget: 'round',
		campaignError: null,
	});
}

function parseLocation( locationOrSearch ) {
	let pathname = '/';
	let params;
	if ( typeof locationOrSearch === 'string' ) {
		try {
			const url = new URL( locationOrSearch, 'http://local.invalid' );
			pathname = url.pathname;
			params = new URLSearchParams( url.search );
		} catch {
			params = new URLSearchParams( locationOrSearch.startsWith( '?' ) ? locationOrSearch.slice( 1 ) : locationOrSearch );
		}
	} else if ( locationOrSearch instanceof URLSearchParams ) {
		params = new URLSearchParams( locationOrSearch );
	} else {
		pathname = locationOrSearch?.pathname || '/';
		params = new URLSearchParams( locationOrSearch?.search || '' );
	}
	return { pathname, params };
}

/**
 * Build the canonical deep link for exactly one available campaign round.
 * @param {{slotId:number,campaignId:string,roundIndex:number}} context
 * @param {any} [locationOrSearch]
 */
export function buildCampaignRoundHref( context, locationOrSearch = typeof window !== 'undefined' ? window.location : '' ) {
	const { pathname, params } = parseLocation( locationOrSearch );
	for ( const key of [ ...CAMPAIGN_QUERY_KEYS, ...LEGACY_RACE_QUERY_KEYS ] ) params.delete( key );
	params.set( 'campaignSlot', String( context.slotId ) );
	params.set( 'campaignId', String( context.campaignId ) );
	params.set( 'campaignRound', String( context.roundIndex ) );
	return `${ pathname }?${ params.toString() }`;
}

export function stripCampaignParamsHref( locationOrSearch = typeof window !== 'undefined' ? window.location : '' ) {
	const { pathname, params } = parseLocation( locationOrSearch );
	for ( const key of CAMPAIGN_QUERY_KEYS ) params.delete( key );
	const query = params.toString();
	return query ? `${ pathname }?${ query }` : pathname;
}
