import {
	CAMPAIGN_DIFFICULTY_PRESETS,
	CAMPAIGN_DRIVER_IDS,
	CAMPAIGN_ROUND_COUNT,
	CAMPAIGN_ROUND_STATUSES,
	CAMPAIGN_SCHEMA_VERSION,
	CAMPAIGN_SLOT_COUNT,
	CAMPAIGN_STATUSES,
	CAMPAIGN_TRACK_IDS,
} from './CampaignConstants.js';
import { validateCampaignGridOrder } from './CampaignGrid.js';
import { validateCampaignClassification } from './CampaignScoring.js';

function isObject( value ) {
	return Boolean( value ) && typeof value === 'object' && ! Array.isArray( value );
}

function deepClone( value ) {
	return JSON.parse( JSON.stringify( value ) );
}

export function isCampaignSlotId( value ) {
	const slotId = Number( value );
	return Number.isInteger( slotId ) && slotId >= 1 && slotId <= CAMPAIGN_SLOT_COUNT;
}

export function validateCampaignSave( input, options = {} ) {
	if ( ! isObject( input ) ) return { valid: false, value: null, error: 'Campaign save is not an object.' };
	const value = /** @type {Record<string, any>} */ ( input );
	if ( value.schemaVersion !== CAMPAIGN_SCHEMA_VERSION ) {
		return { valid: false, value: null, error: `Unsupported campaign schemaVersion ${ value.schemaVersion }.` };
	}
	if ( typeof value.campaignId !== 'string' || ! /^campaign-[a-z0-9-]+$/i.test( value.campaignId ) ) {
		return { valid: false, value: null, error: 'Campaign ID is invalid.' };
	}
	if ( ! isCampaignSlotId( value.slotId ) || ( options.slotId !== undefined && Number( value.slotId ) !== Number( options.slotId ) ) ) {
		return { valid: false, value: null, error: 'Campaign slotId is invalid.' };
	}
	if ( ! [ CAMPAIGN_STATUSES.ACTIVE, CAMPAIGN_STATUSES.COMPLETED_PENDING_ARCHIVE ].includes( value.status ) ) {
		return { valid: false, value: null, error: 'Campaign status is invalid.' };
	}
	if ( ! Number.isInteger( value.seed ) ) return { valid: false, value: null, error: 'Campaign seed is invalid.' };
	if ( ! CAMPAIGN_DIFFICULTY_PRESETS.includes( value.difficultyPreset ) ) {
		return { valid: false, value: null, error: 'Campaign difficulty preset is invalid.' };
	}
	if ( ! Number.isInteger( value.currentRoundIndex ) || value.currentRoundIndex < 0 || value.currentRoundIndex >= CAMPAIGN_ROUND_COUNT ) {
		return { valid: false, value: null, error: 'Campaign currentRoundIndex is invalid.' };
	}
	if ( ! Array.isArray( value.drivers ) || value.drivers.length !== CAMPAIGN_DRIVER_IDS.length ) {
		return { valid: false, value: null, error: 'Campaign roster must contain six drivers.' };
	}
	const driverIds = value.drivers.map( ( driver ) => Number( driver?.id ) );
	if ( new Set( driverIds ).size !== CAMPAIGN_DRIVER_IDS.length || CAMPAIGN_DRIVER_IDS.some( ( id ) => ! driverIds.includes( id ) ) ) {
		return { valid: false, value: null, error: 'Campaign roster IDs are invalid.' };
	}
	if ( ! Array.isArray( value.rounds ) || value.rounds.length !== CAMPAIGN_ROUND_COUNT ) {
		return { valid: false, value: null, error: 'Campaign calendar must contain four rounds.' };
	}
	const tracks = value.rounds.map( ( round ) => round?.trackId );
	if ( new Set( tracks ).size !== CAMPAIGN_TRACK_IDS.length || CAMPAIGN_TRACK_IDS.some( ( id ) => ! tracks.includes( id ) ) ) {
		return { valid: false, value: null, error: 'Campaign calendar track IDs are invalid.' };
	}
	const expectedLaps = [ 1, 3, 3, 5 ];
	for ( let index = 0; index < value.rounds.length; index ++ ) {
		const round = value.rounds[ index ];
		if ( ! isObject( round ) || round.index !== index || round.laps !== expectedLaps[ index ] || ! Number.isInteger( round.seed ) ) {
			return { valid: false, value: null, error: `Campaign round ${ index } is invalid.` };
		}
		if ( ! Object.values( CAMPAIGN_ROUND_STATUSES ).includes( round.status ) ) {
			return { valid: false, value: null, error: `Campaign round ${ index } status is invalid.` };
		}
		if ( round.status !== CAMPAIGN_ROUND_STATUSES.LOCKED ) {
			const gridValidation = validateCampaignGridOrder( round.gridOrder );
			if ( ! gridValidation.valid ) return { valid: false, value: null, error: `Campaign round ${ index }: ${ gridValidation.error }` };
		}
		if ( round.result !== null ) {
			if ( ! isObject( round.result ) || round.result.committed !== true ) {
				return { valid: false, value: null, error: `Campaign round ${ index } result is invalid.` };
			}
			const resultValidation = validateCampaignClassification( round.result.classification );
			if ( ! resultValidation.valid ) return { valid: false, value: null, error: resultValidation.error };
		}
	}
	return { valid: true, value: deepClone( value ), error: null };
}

export function validateCampaignArchiveEntry( input ) {
	if ( ! isObject( input ) ) return { valid: false, value: null, error: 'Campaign archive entry is not an object.' };
	const entry = /** @type {Record<string, any>} */ ( input );
	if ( entry.status !== CAMPAIGN_STATUSES.ARCHIVED || ! isObject( entry.campaign ) ) {
		return { valid: false, value: null, error: 'Campaign archive entry status is invalid.' };
	}
	const campaignValidation = validateCampaignSave( {
		...entry.campaign,
		status: CAMPAIGN_STATUSES.COMPLETED_PENDING_ARCHIVE,
	} );
	if ( ! campaignValidation.valid ) return campaignValidation;
	if ( entry.campaignId !== entry.campaign.campaignId || ! Array.isArray( entry.finalStandings ) || entry.finalStandings.length !== 6 ) {
		return { valid: false, value: null, error: 'Campaign archive final snapshot is invalid.' };
	}
	if ( typeof entry.completedAt !== 'string' || typeof entry.medal !== 'string' ) {
		return { valid: false, value: null, error: 'Campaign archive completion data is invalid.' };
	}
	return { valid: true, value: deepClone( entry ), error: null };
}

export function parseCampaignJson( raw, validator = validateCampaignSave ) {
	if ( typeof raw !== 'string' || raw.length === 0 ) return { valid: false, value: null, error: 'Campaign JSON is missing.' };
	try {
		return validator( JSON.parse( raw ) );
	} catch {
		return { valid: false, value: null, error: 'Campaign JSON is corrupted.' };
	}
}

export function migrateCampaignSave( input ) {
	return validateCampaignSave( input );
}
