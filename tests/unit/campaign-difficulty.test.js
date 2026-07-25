import { describe, expect, it } from 'vitest';
import {
	DEFAULT_CAMPAIGN_DIFFICULTY,
	normalizeCampaignDifficulty,
	resolveCampaignDifficultyByDriverId,
} from '../../js/campaign/CampaignDifficulty.js';

describe( 'CampaignDifficulty', () => {
	it( 'assigns the named Campaign Default profiles', () => {
		expect( resolveCampaignDifficultyByDriverId( 'campaign-default' ) ).toEqual( {
			'1001': 'expert',
			'1002': 'hard',
			'1003': 'hard',
			'1004': 'medium',
			'1005': 'easy',
		} );
	} );

	it.each( [ 'easy', 'medium', 'hard', 'expert' ] )( 'assigns %s to the whole AI field', ( preset ) => {
		expect( new Set( Object.values( resolveCampaignDifficultyByDriverId( preset ) ) ) ).toEqual( new Set( [ preset ] ) );
	} );

	it( 'falls back to Campaign Default for invalid input', () => {
		expect( normalizeCampaignDifficulty( 'impossible' ) ).toBe( DEFAULT_CAMPAIGN_DIFFICULTY );
	} );
} );
