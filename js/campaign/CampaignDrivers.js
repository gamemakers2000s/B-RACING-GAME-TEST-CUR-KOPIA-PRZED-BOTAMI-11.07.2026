import { CAMPAIGN_BOT_IDS, CAMPAIGN_PLAYER_ID } from './CampaignConstants.js';

export const CAMPAIGN_PLAYER = Object.freeze( {
	id: CAMPAIGN_PLAYER_ID,
	label: 'YOU',
	nickname: 'You',
	type: 'player',
	icon: 'helmet',
	description: 'The player-controlled season entry.',
} );

export const CAMPAIGN_DRIVERS = Object.freeze( [
	Object.freeze( {
		id: CAMPAIGN_BOT_IDS[ 0 ],
		label: 'Vex',
		nickname: 'The Apex',
		type: 'bot',
		modelId: 'vehicle-truck-green',
		icon: 'vex',
		description: 'The benchmark rival: precise, fast and relentless.',
		defaultDifficulty: 'expert',
	} ),
	Object.freeze( {
		id: CAMPAIGN_BOT_IDS[ 1 ],
		label: 'Rook',
		nickname: 'The Wall',
		type: 'bot',
		modelId: 'vehicle-truck-red',
		icon: 'rook',
		description: 'A dependable front-runner with a hard pace profile.',
		defaultDifficulty: 'hard',
	} ),
	Object.freeze( {
		id: CAMPAIGN_BOT_IDS[ 2 ],
		label: 'Nova',
		nickname: 'The Spark',
		type: 'bot',
		modelId: 'vehicle-f1-blue',
		icon: 'nova',
		description: 'A vivid challenger running the same hard profile as Rook.',
		defaultDifficulty: 'hard',
	} ),
	Object.freeze( {
		id: CAMPAIGN_BOT_IDS[ 3 ],
		label: 'Mako',
		nickname: 'The Hunter',
		type: 'bot',
		modelId: 'vehicle-f1-yellow',
		icon: 'mako',
		description: 'A balanced opponent on the medium profile.',
		defaultDifficulty: 'medium',
	} ),
	Object.freeze( {
		id: CAMPAIGN_BOT_IDS[ 4 ],
		label: 'Jinx',
		nickname: 'The Wildcard',
		type: 'bot',
		modelId: 'vehicle-f1-purple',
		icon: 'jinx',
		description: 'The accessible rival, using the easy profile.',
		defaultDifficulty: 'easy',
	} ),
] );

export const CAMPAIGN_ROSTER = Object.freeze( [ CAMPAIGN_PLAYER, ...CAMPAIGN_DRIVERS ] );

const DRIVER_BY_ID = new Map( CAMPAIGN_ROSTER.map( ( driver ) => [ driver.id, driver ] ) );

export function campaignDriverById( driverId ) {
	return DRIVER_BY_ID.get( Number( driverId ) ) ?? null;
}

export function campaignLabelForDriverId( driverId ) {
	return campaignDriverById( driverId )?.label ?? `Car ${ Number( driverId ) }`;
}
