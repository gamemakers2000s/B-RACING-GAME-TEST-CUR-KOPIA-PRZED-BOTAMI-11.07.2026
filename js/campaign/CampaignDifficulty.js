import { CAMPAIGN_DIFFICULTY_PRESETS } from './CampaignConstants.js';
import { CAMPAIGN_DRIVERS } from './CampaignDrivers.js';

export const DEFAULT_CAMPAIGN_DIFFICULTY = 'campaign-default';

export function normalizeCampaignDifficulty( value, fallback = DEFAULT_CAMPAIGN_DIFFICULTY ) {
	const raw = String( value ?? '' ).trim().toLowerCase();
	return CAMPAIGN_DIFFICULTY_PRESETS.includes( raw ) ? raw : fallback;
}

export function resolveCampaignDifficultyByDriverId( preset ) {
	const normalized = normalizeCampaignDifficulty( preset );
	return Object.freeze( Object.fromEntries( CAMPAIGN_DRIVERS.map( ( driver ) => [
		String( driver.id ),
		normalized === DEFAULT_CAMPAIGN_DIFFICULTY ? driver.defaultDifficulty : normalized,
	] ) ) );
}

export function createCampaignRoster( preset ) {
	const difficultyByDriverId = resolveCampaignDifficultyByDriverId( preset );
	return Object.freeze( [
		Object.freeze( { id: 0, label: 'YOU', type: 'player' } ),
		...CAMPAIGN_DRIVERS.map( ( driver ) => Object.freeze( {
			...driver,
			difficulty: difficultyByDriverId[ String( driver.id ) ],
		} ) ),
	] );
}
