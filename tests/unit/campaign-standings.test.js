import { describe, expect, it } from 'vitest';
import { buildCampaignStandings, buildCampaignHeadToHead } from '../../js/campaign/CampaignStandings.js';
import { CAMPAIGN_ROSTER } from '../../js/campaign/CampaignDrivers.js';

function result( order ) {
	const points = [ 10, 7, 5, 3, 2, 1 ];
	return {
		committed: true,
		classification: order.map( ( driverId, index ) => ( {
			driverId,
			position: index + 1,
			points: points[ index ],
		} ) ),
	};
}

describe( 'CampaignStandings', () => {
	it( 'uses stable driver ID before the first round', () => {
		expect( buildCampaignStandings( [], CAMPAIGN_ROSTER ).map( ( row ) => row.driverId ) )
			.toEqual( [ 0, 1001, 1002, 1003, 1004, 1005 ] );
	} );

	it( 'sorts by points, wins, seconds, thirds, latest round, then stable ID', () => {
		const rounds = [
			{ result: result( [ 1001, 1002, 1003, 0, 1004, 1005 ] ) },
			{ result: result( [ 1002, 1001, 0, 1003, 1005, 1004 ] ) },
		];
		const standings = buildCampaignStandings( rounds, CAMPAIGN_ROSTER );
		expect( standings[ 0 ].driverId ).toBe( 1002 );
		expect( standings[ 0 ].wins ).toBe( 1 );
		expect( standings[ 0 ].secondPlaces ).toBe( 1 );
		expect( standings.find( ( row ) => row.driverId === 0 )?.roundPositions ).toEqual( [ 4, 3 ] );
	} );

	it( 'handles a three-way tie with the latest common round', () => {
		const rounds = [
			{ result: result( [ 1001, 1002, 1003, 0, 1004, 1005 ] ) },
			{ result: result( [ 1003, 1001, 1002, 0, 1004, 1005 ] ) },
			{ result: result( [ 1002, 1003, 1001, 0, 1004, 1005 ] ) },
		];
		const top = buildCampaignStandings( rounds, CAMPAIGN_ROSTER ).slice( 0, 3 );
		expect( top.map( ( row ) => row.driverId ) ).toEqual( [ 1002, 1003, 1001 ] );
	} );

	it( 'builds player head-to-head records', () => {
		const rounds = [ { result: result( [ 0, 1001, 1002, 1003, 1004, 1005 ] ) } ];
		expect( buildCampaignHeadToHead( rounds )[ '1001' ] ).toEqual( { playerWins: 1, rivalWins: 0 } );
	} );
} );
