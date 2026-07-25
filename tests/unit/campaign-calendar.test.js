import { describe, expect, it } from 'vitest';
import { createCampaignCalendar, deriveCampaignRoundSeed } from '../../js/campaign/CampaignCalendar.js';

describe( 'CampaignCalendar', () => {
	it( 'creates the fixed four-round 1/3/3/5 season', () => {
		const rounds = createCampaignCalendar( 123456789 );
		expect( rounds ).toHaveLength( 4 );
		expect( rounds.map( ( round ) => round.trackId ) ).toEqual( [
			'sprint-straight',
			expect.stringMatching( /^(default|default1)$/ ),
			expect.stringMatching( /^(default|default1)$/ ),
			'default2',
		] );
		expect( new Set( rounds.map( ( round ) => round.trackId ) ).size ).toBe( 4 );
		expect( rounds.map( ( round ) => round.laps ) ).toEqual( [ 1, 3, 3, 5 ] );
		expect( rounds.map( ( round ) => round.layout ) ).toEqual( [
			'point-to-point', 'circuit', 'circuit', 'circuit',
		] );
	} );

	it( 'is deterministic and derives stable round seeds', () => {
		expect( createCampaignCalendar( 7 ) ).toEqual( createCampaignCalendar( 7 ) );
		expect( deriveCampaignRoundSeed( 7, 2, 'default1' ) )
			.toBe( deriveCampaignRoundSeed( 7, 2, 'default1' ) );
	} );

	it( 'can change the middle order for another seed', () => {
		const observed = new Set();
		for ( let seed = 1; seed <= 12; seed ++ ) {
			observed.add( createCampaignCalendar( seed ).slice( 1, 3 ).map( ( round ) => round.trackId ).join( ',' ) );
		}
		expect( observed.size ).toBe( 2 );
	} );
} );
