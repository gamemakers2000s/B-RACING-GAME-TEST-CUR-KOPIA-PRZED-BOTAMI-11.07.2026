import {
	CAMPAIGN_DRIVER_IDS,
	CAMPAIGN_FIELD_SIZE,
	CAMPAIGN_FINISH_STATUSES,
	CAMPAIGN_POINTS_BY_POSITION,
} from './CampaignConstants.js';

export function campaignPointsForPosition( position ) {
	const value = Number( position );
	if ( ! Number.isInteger( value ) || value < 1 || value > CAMPAIGN_FIELD_SIZE ) return null;
	return CAMPAIGN_POINTS_BY_POSITION[ value - 1 ];
}

export function validateCampaignClassification( classification ) {
	if ( ! Array.isArray( classification ) || classification.length !== CAMPAIGN_FIELD_SIZE ) {
		return { valid: false, error: 'Campaign classification must contain six drivers.' };
	}
	const ids = new Set();
	const positions = new Set();
	for ( const row of classification ) {
		const driverId = Number( row?.driverId ?? row?.id );
		const position = Number( row?.position );
		if ( ! CAMPAIGN_DRIVER_IDS.includes( driverId ) ) {
			return { valid: false, error: `Unknown campaign driver ${ driverId }.` };
		}
		if ( ids.has( driverId ) ) return { valid: false, error: `Duplicate campaign driver ${ driverId }.` };
		if ( ! Number.isInteger( position ) || position < 1 || position > CAMPAIGN_FIELD_SIZE ) {
			return { valid: false, error: `Invalid campaign position ${ position }.` };
		}
		if ( positions.has( position ) ) return { valid: false, error: `Duplicate campaign position ${ position }.` };
		ids.add( driverId );
		positions.add( position );
	}
	return { valid: true, error: null };
}

export function scoreCampaignClassification( classification ) {
	const validation = validateCampaignClassification( classification );
	if ( ! validation.valid ) throw new Error( validation.error );
	return [ ...classification ]
		.sort( ( a, b ) => Number( a.position ) - Number( b.position ) )
		.map( ( row ) => ( {
			driverId: Number( row.driverId ?? row.id ),
			position: Number( row.position ),
			points: /** @type {number} */ ( campaignPointsForPosition( row.position ) ),
			finishStatus: row.finishStatus === CAMPAIGN_FINISH_STATUSES.CLASSIFIED
				? CAMPAIGN_FINISH_STATUSES.CLASSIFIED
				: CAMPAIGN_FINISH_STATUSES.FINISHED,
			lap: Number( row.lap ) || 0,
			s: Number( row.s ) || 0,
			distance: Number( row.distance ) || 0,
		} ) );
}
