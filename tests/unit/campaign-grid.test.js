import { describe, expect, it } from 'vitest';
import {
	createFirstCampaignGrid,
	createNextCampaignGrid,
	validateCampaignGridOrder,
} from '../../js/campaign/CampaignGrid.js';

describe( 'CampaignGrid', () => {
	it( 'keeps the player last and deterministically shuffles five bots in round one', () => {
		const first = createFirstCampaignGrid( 123 );
		expect( first.at( - 1 ) ).toBe( 0 );
		expect( first ).toEqual( createFirstCampaignGrid( 123 ) );
		expect( validateCampaignGridOrder( first ).valid ).toBe( true );
	} );

	it( 'reverses the season standings for the next round', () => {
		const standings = [ 1001, 0, 1002, 1003, 1004, 1005 ].map( ( driverId, index ) => ( {
			driverId,
			position: index + 1,
		} ) );
		expect( createNextCampaignGrid( standings ) ).toEqual( [ 1005, 1004, 1003, 1002, 0, 1001 ] );
	} );

	it( 'rejects duplicates and unknown IDs', () => {
		expect( validateCampaignGridOrder( [ 1001, 1002, 1003, 1004, 1004, 0 ] ).valid ).toBe( false );
		expect( validateCampaignGridOrder( [ 1001, 1002, 1003, 1004, 1005, 99 ] ).valid ).toBe( false );
	} );
} );
