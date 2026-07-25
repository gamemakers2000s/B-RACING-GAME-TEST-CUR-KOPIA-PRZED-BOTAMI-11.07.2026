import { CAMPAIGN_MEDALS } from './CampaignConstants.js';
import { normalizeCampaignDifficulty } from './CampaignDifficulty.js';

export function campaignMedalForResult( finalPosition, difficultyPreset ) {
	const position = Number( finalPosition );
	if ( ! Number.isInteger( position ) || position < 1 || position > 6 ) return null;
	const difficulty = normalizeCampaignDifficulty( difficultyPreset );
	if ( position === 1 && difficulty === 'expert' ) return CAMPAIGN_MEDALS.AUTHOR;
	if ( position === 1 ) return CAMPAIGN_MEDALS.GOLD;
	if ( position <= 3 ) return CAMPAIGN_MEDALS.SILVER;
	return CAMPAIGN_MEDALS.BRONZE;
}
