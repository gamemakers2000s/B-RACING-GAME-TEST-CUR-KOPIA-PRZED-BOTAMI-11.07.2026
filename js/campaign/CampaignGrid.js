import { CAMPAIGN_BOT_IDS, CAMPAIGN_DRIVER_IDS, CAMPAIGN_PLAYER_ID } from './CampaignConstants.js';
import { deterministicShuffle, hashCampaignParts } from './CampaignCalendar.js';
import { createReverseCampaignGrid } from './CampaignStandings.js';

export function validateCampaignGridOrder( gridOrder ) {
	if ( ! Array.isArray( gridOrder ) || gridOrder.length !== CAMPAIGN_DRIVER_IDS.length ) {
		return { valid: false, error: 'Campaign grid must contain exactly six drivers.' };
	}
	const ids = gridOrder.map( Number );
	if ( new Set( ids ).size !== CAMPAIGN_DRIVER_IDS.length ) {
		return { valid: false, error: 'Campaign grid contains duplicate drivers.' };
	}
	if ( ids.some( ( id ) => ! CAMPAIGN_DRIVER_IDS.includes( id ) ) ) {
		return { valid: false, error: 'Campaign grid contains an unknown driver.' };
	}
	return { valid: true, error: null };
}

export function createFirstCampaignGrid( campaignSeed ) {
	return [
		...deterministicShuffle( CAMPAIGN_BOT_IDS, hashCampaignParts( campaignSeed, 'round-1-grid' ) ),
		CAMPAIGN_PLAYER_ID,
	];
}

export function createNextCampaignGrid( standings ) {
	const grid = createReverseCampaignGrid( standings );
	const validation = validateCampaignGridOrder( grid );
	if ( ! validation.valid ) throw new Error( validation.error );
	return grid;
}
