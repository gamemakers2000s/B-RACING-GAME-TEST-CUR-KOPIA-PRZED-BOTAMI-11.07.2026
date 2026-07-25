import { describe, expect, it } from 'vitest';
import {
	campaignPointsForPosition,
	scoreCampaignClassification,
	validateCampaignClassification,
} from '../../js/campaign/CampaignScoring.js';

const validClassification = [ 1001, 0, 1002, 1003, 1004, 1005 ].map( ( driverId, index ) => ( {
	driverId,
	position: index + 1,
	finishStatus: index < 3 ? 'finished' : 'classified',
} ) );

describe( 'CampaignScoring', () => {
	it( 'uses the 10/7/5/3/2/1 table only', () => {
		expect( [ 1, 2, 3, 4, 5, 6 ].map( campaignPointsForPosition ) ).toEqual( [ 10, 7, 5, 3, 2, 1 ] );
		expect( campaignPointsForPosition( 0 ) ).toBeNull();
		expect( campaignPointsForPosition( 7 ) ).toBeNull();
	} );

	it( 'scores six unique participants and preserves finish status', () => {
		const scored = scoreCampaignClassification( validClassification );
		expect( scored.map( ( row ) => row.points ) ).toEqual( [ 10, 7, 5, 3, 2, 1 ] );
		expect( scored[ 5 ].finishStatus ).toBe( 'classified' );
	} );

	it( 'rejects duplicate drivers and positions', () => {
		expect( validateCampaignClassification( validClassification.slice( 0, 5 ) ).valid ).toBe( false );
		expect( validateCampaignClassification( validClassification.map( ( row, index ) => (
			index === 5 ? { ...row, driverId: 1004 } : row
		) ) ).valid ).toBe( false );
		expect( validateCampaignClassification( validClassification.map( ( row, index ) => (
			index === 5 ? { ...row, position: 5 } : row
		) ) ).valid ).toBe( false );
	} );
} );
