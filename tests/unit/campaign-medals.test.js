import { describe, expect, it } from 'vitest';
import { campaignMedalForResult } from '../../js/campaign/CampaignMedals.js';

describe( 'CampaignMedals', () => {
	it.each( [
		[ 4, 'expert', 'Bronze' ],
		[ 3, 'expert', 'Silver' ],
		[ 2, 'easy', 'Silver' ],
		[ 1, 'hard', 'Gold' ],
		[ 1, 'campaign-default', 'Gold' ],
		[ 1, 'expert', 'Author' ],
	] )( 'awards P%s on %s as %s', ( position, difficulty, medal ) => {
		expect( campaignMedalForResult( position, difficulty ) ).toBe( medal );
	} );

	it( 'rejects an invalid final position', () => {
		expect( campaignMedalForResult( 0, 'expert' ) ).toBeNull();
	} );
} );
