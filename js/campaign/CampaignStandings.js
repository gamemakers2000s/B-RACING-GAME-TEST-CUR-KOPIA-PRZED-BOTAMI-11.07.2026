import { CAMPAIGN_DRIVER_IDS, CAMPAIGN_PLAYER_ID } from './CampaignConstants.js';

function completedResults( rounds ) {
	return ( Array.isArray( rounds ) ? rounds : [] )
		.map( ( round ) => round?.result )
		.filter( ( result ) => result?.committed && Array.isArray( result.classification ) );
}

function compareStandingRows( a, b ) {
	return b.points - a.points
		|| b.wins - a.wins
		|| b.secondPlaces - a.secondPlaces
		|| b.thirdPlaces - a.thirdPlaces
		|| ( a.lastRoundPosition ?? Number.MAX_SAFE_INTEGER ) - ( b.lastRoundPosition ?? Number.MAX_SAFE_INTEGER )
		|| a.driverId - b.driverId;
}

/**
 * @param {any[]} rounds
 * @param {readonly any[]} drivers
 */
export function buildCampaignStandings( rounds, drivers = [] ) {
	const labelById = new Map( drivers.map( ( driver ) => [ Number( driver.id ), driver.label ] ) );
	const rows = new Map( CAMPAIGN_DRIVER_IDS.map( ( driverId ) => [ driverId, {
		driverId,
		label: labelById.get( driverId ) ?? ( driverId === CAMPAIGN_PLAYER_ID ? 'YOU' : `Driver ${ driverId }` ),
		points: 0,
		wins: 0,
		secondPlaces: 0,
		thirdPlaces: 0,
		podiums: 0,
		averageFinish: null,
		bestFinish: null,
		worstFinish: null,
		roundPositions: [],
		lastRoundPosition: null,
	} ] ) );

	for ( const result of completedResults( rounds ) ) {
		for ( const classification of result.classification ) {
			const row = rows.get( Number( classification.driverId ) );
			if ( ! row ) continue;
			const position = Number( classification.position );
			row.points += Number( classification.points ) || 0;
			row.roundPositions.push( position );
			row.lastRoundPosition = position;
			if ( position === 1 ) row.wins ++;
			if ( position === 2 ) row.secondPlaces ++;
			if ( position === 3 ) row.thirdPlaces ++;
			if ( position <= 3 ) row.podiums ++;
			row.bestFinish = row.bestFinish === null ? position : Math.min( row.bestFinish, position );
			row.worstFinish = row.worstFinish === null ? position : Math.max( row.worstFinish, position );
		}
	}

	const ranked = [ ...rows.values() ];
	for ( const row of ranked ) {
		if ( row.roundPositions.length > 0 ) {
			row.averageFinish = row.roundPositions.reduce( ( total, position ) => total + position, 0 ) / row.roundPositions.length;
		}
	}
	ranked.sort( compareStandingRows );
	return ranked.map( ( row, index ) => ( { ...row, position: index + 1 } ) );
}

export function createReverseCampaignGrid( standings ) {
	if ( ! Array.isArray( standings ) || standings.length !== CAMPAIGN_DRIVER_IDS.length ) {
		throw new Error( 'Reverse campaign grid requires six standing rows.' );
	}
	const ids = standings.map( ( row ) => Number( row.driverId ?? row.id ) );
	if ( new Set( ids ).size !== CAMPAIGN_DRIVER_IDS.length || ids.some( ( id ) => ! CAMPAIGN_DRIVER_IDS.includes( id ) ) ) {
		throw new Error( 'Reverse campaign grid contains invalid driver IDs.' );
	}
	return ids.reverse();
}

export function buildCampaignHeadToHead( rounds, playerId = CAMPAIGN_PLAYER_ID ) {
	const records = Object.fromEntries( CAMPAIGN_DRIVER_IDS
		.filter( ( id ) => id !== playerId )
		.map( ( id ) => [ String( id ), { playerWins: 0, rivalWins: 0 } ] ) );
	for ( const result of completedResults( rounds ) ) {
		const positionById = new Map( result.classification.map( ( row ) => [ Number( row.driverId ), Number( row.position ) ] ) );
		const playerPosition = positionById.get( playerId );
		if ( ! playerPosition ) continue;
		for ( const [ id, record ] of Object.entries( records ) ) {
			const rivalPosition = positionById.get( Number( id ) );
			if ( ! rivalPosition ) continue;
			if ( playerPosition < rivalPosition ) record.playerWins ++;
			else record.rivalWins ++;
		}
	}
	return records;
}

/**
 * @param {any[]} rounds
 * @param {readonly any[]} drivers
 */
export function buildCampaignPositionHistory( rounds, drivers = [] ) {
	const history = Object.fromEntries( CAMPAIGN_DRIVER_IDS.map( ( id ) => [ String( id ), [] ] ) );
	const completed = ( Array.isArray( rounds ) ? rounds : [] ).filter( ( round ) => round?.result?.committed );
	for ( let count = 1; count <= completed.length; count ++ ) {
		const standings = buildCampaignStandings( completed.slice( 0, count ), drivers );
		for ( const row of standings ) history[ String( row.driverId ) ].push( row.position );
	}
	return history;
}
