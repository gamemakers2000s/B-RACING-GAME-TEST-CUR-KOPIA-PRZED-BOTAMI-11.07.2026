import { describe, expect, it } from 'vitest';
import {
	emptyRaceMedals,
	isRaceMedalWin,
	raceMedalStorageKey,
	readRaceMedals,
	recordRaceWin,
} from '../../js/RaceMedals.js';

function createStorage() {
	const values = new Map();
	return {
		getItem: ( key ) => values.get( key ) ?? null,
		setItem: ( key, value ) => values.set( key, String( value ) ),
		values,
	};
}

describe( 'RaceMedals', () => {
	it( 'uses the versioned namespace and returns a closed default state', () => {
		const storage = createStorage();
		expect( raceMedalStorageKey( 'racing.test.', 'default' ) )
			.toBe( 'racing.test.raceMedals.v1.default' );
		expect( readRaceMedals( 'default', { storage, storageNamespace: 'racing.test.' } ) )
			.toEqual( emptyRaceMedals() );
		expect( readRaceMedals( '__draft__', { storage } ) ).toBeNull();
	} );

	it( 'records only the difficulty that was won', () => {
		const storage = createStorage();
		const result = recordRaceWin( 'default1', 'hard', {
			storage,
			storageNamespace: 'racing.test.',
		} );
		expect( result.earned ).toBe( true );
		expect( result.state?.wins ).toEqual( {
			easy: false,
			medium: false,
			hard: true,
			expert: false,
		} );
		expect( recordRaceWin( 'default1', 'hard', {
			storage,
			storageNamespace: 'racing.test.',
		} ).earned ).toBe( false );
	} );

	it( 'fails closed for malformed state and unsupported inputs', () => {
		const storage = createStorage();
		storage.setItem( 'racing.raceMedals.v1.default', '{"v":2,"wins":{"easy":true}}' );
		expect( readRaceMedals( 'default', { storage } ) ).toEqual( emptyRaceMedals() );
		expect( recordRaceWin( 'custom', 'medium', { storage } ).state ).toBeNull();
		expect( recordRaceWin( 'default', 'impossible', { storage } ).state ).toBeNull();
	} );

	it( 'qualifies only first-place library races with opponents and valid laps', () => {
		const base = {
			trackId: 'default',
			difficulty: 'medium',
			opponents: 3,
			laps: 3,
			playerPosition: 1,
		};
		expect( isRaceMedalWin( base ) ).toBe( true );
		expect( isRaceMedalWin( { ...base, playerPosition: 2 } ) ).toBe( false );
		expect( isRaceMedalWin( { ...base, opponents: 0 } ) ).toBe( false );
		expect( isRaceMedalWin( { ...base, laps: 1 } ) ).toBe( false );
		expect( isRaceMedalWin( { ...base, laps: 1, sprint: true } ) ).toBe( true );
		expect( isRaceMedalWin( { ...base, trackId: '__draft__' } ) ).toBe( false );
	} );
} );
