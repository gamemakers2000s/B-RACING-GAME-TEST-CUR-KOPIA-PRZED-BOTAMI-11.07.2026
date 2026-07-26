import { describe, expect, it } from 'vitest';
import {
	DEFAULT_TARGETS,
	getTrackTargets,
	isMedalUpgrade,
	medalForTime,
	medalRank,
	newlyUnlockedMedals,
} from '../../js/TrackMedals.js';

describe( 'TrackMedals', () => {
	it( 'exposes calibrated targets for every library track', () => {
		expect( getTrackTargets( null ) ).toEqual( DEFAULT_TARGETS );
		expect( getTrackTargets( 'default' ) ).toEqual( DEFAULT_TARGETS );
		expect( getTrackTargets( 'default1' ) ).toEqual( {
			author: 13.6,
			gold: 16,
			silver: 17.6,
			bronze: 19.2,
		} );
		expect( getTrackTargets( 'default2' ) ).toEqual( {
			author: 16.5,
			gold: 19.5,
			silver: 21.5,
			bronze: 23.5,
		} );
		expect( getTrackTargets( 'sprint-straight' ) ).toEqual( {
			author: 4.6,
			gold: 5.5,
			silver: 6,
			bronze: 6.5,
		} );
		expect( getTrackTargets( 'custom-map' ) ).toBeNull();
	} );

	it( 'awards medals with strict less-than thresholds', () => {
		const targets = DEFAULT_TARGETS;
		expect( medalForTime( null, targets ) ).toBeNull();
		expect( medalForTime( 12, targets ) ).toBeNull();
		expect( medalForTime( 11.99, targets ) ).toBe( 'bronze' );
		expect( medalForTime( 11, targets ) ).toBe( 'bronze' );
		expect( medalForTime( 10.99, targets ) ).toBe( 'silver' );
		expect( medalForTime( 10, targets ) ).toBe( 'silver' );
		expect( medalForTime( 9.99, targets ) ).toBe( 'gold' );
		expect( medalForTime( 8.5, targets ) ).toBe( 'gold' );
		expect( medalForTime( 8.49, targets ) ).toBe( 'author' );
		expect( medalForTime( 0, targets ) ).toBe( 'author' );
	} );

	it.each( [
		[ 'default', 12 ],
		[ 'default1', 19.2 ],
		[ 'default2', 23.5 ],
		[ 'sprint-straight', 6.5 ],
	] )( 'keeps the bronze boundary strict for %s', ( trackId, bronze ) => {
		const targets = getTrackTargets( trackId );
		expect( medalForTime( bronze, targets ) ).toBeNull();
		expect( medalForTime( bronze - 0.001, targets ) ).toBe( 'bronze' );
	} );

	it( 'compares medal ranks for upgrades', () => {
		expect( medalRank( null ) ).toBe( -1 );
		expect( medalRank( 'bronze' ) ).toBe( 0 );
		expect( medalRank( 'author' ) ).toBe( 3 );
		expect( isMedalUpgrade( 'silver', 'bronze' ) ).toBe( true );
		expect( isMedalUpgrade( 'bronze', 'gold' ) ).toBe( false );
		expect( isMedalUpgrade( 'bronze', null ) ).toBe( true );
		expect( isMedalUpgrade( null, 'bronze' ) ).toBe( false );
	} );

	it( 'lists newly unlocked medals weakest to strongest', () => {
		expect( newlyUnlockedMedals( 'gold', null ) ).toEqual( [ 'bronze', 'silver', 'gold' ] );
		expect( newlyUnlockedMedals( 'author', 'bronze' ) ).toEqual( [ 'silver', 'gold', 'author' ] );
		expect( newlyUnlockedMedals( 'silver', 'silver' ) ).toEqual( [] );
		expect( newlyUnlockedMedals( 'bronze', 'gold' ) ).toEqual( [] );
		expect( newlyUnlockedMedals( 'bronze', null ) ).toEqual( [ 'bronze' ] );
	} );
} );
