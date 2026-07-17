import { describe, expect, it, vi } from 'vitest';
import { PlayerPreferences } from '../../js/settings/PlayerPreferences.js';
import { formatDelta, lapDeltaBest, lapDeltaGhost } from '../../js/ui/CheckpointToast.js';

const KEY = 'racing.test.settings.speedUnit';
const GHOST_KEY = 'racing.test.settings.ghostEnabled';
const TOASTS_KEY = 'racing.test.settings.splitToastsEnabled';
const DOCK_KEY = 'racing.test.settings.splitToastsDocked';

function createMapStorage( initial = {} ) {
	/** @type {Map<string, string>} */
	const map = new Map( Object.entries( initial ) );
	return {
		getItem: vi.fn( ( key ) => ( map.has( key ) ? map.get( key ) : null ) ),
		setItem: vi.fn( ( key, value ) => { map.set( key, String( value ) ); } ),
		_map: map,
	};
}

function createPreferences( storage, speedInitial = null ) {
	if ( speedInitial !== null && speedInitial !== undefined ) {
		storage._map.set( KEY, speedInitial );
	}
	return new PlayerPreferences( {
		storage,
		speedUnitKey: KEY,
		ghostEnabledKey: GHOST_KEY,
		splitToastsEnabledKey: TOASTS_KEY,
		splitToastsDockedKey: DOCK_KEY,
	} );
}

describe( 'PlayerPreferences', () => {
	it.each( [
		[ null, 'kmh' ],
		[ 'kmh', 'kmh' ],
		[ 'mph', 'mph' ],
		[ 'invalid-value', 'kmh' ],
	] )( 'loads %s as %s', ( stored, expected ) => {
		const preferences = createPreferences( createMapStorage(), stored );
		expect( preferences.getSpeedUnit() ).toBe( expected );
	} );

	it( 'writes exactly the selected unit and notifies subscribers', () => {
		const storage = createMapStorage();
		const preferences = createPreferences( storage );
		const listener = vi.fn();
		preferences.subscribe( listener );

		expect( preferences.setSpeedUnit( 'mph' ) ).toBe( 'mph' );
		expect( storage.setItem ).toHaveBeenCalledWith( KEY, 'mph' );
		expect( listener ).toHaveBeenCalledWith( 'mph' );
	} );

	it( 'toggles both directions', () => {
		const preferences = createPreferences( createMapStorage() );
		expect( preferences.toggleSpeedUnit() ).toBe( 'mph' );
		expect( preferences.toggleSpeedUnit() ).toBe( 'kmh' );
	} );

	it( 'does not write or notify when the normalized value is unchanged', () => {
		const storage = createMapStorage();
		const preferences = createPreferences( storage, 'mph' );
		const listener = vi.fn();
		preferences.subscribe( listener );

		preferences.setSpeedUnit( 'mph' );
		expect( storage.setItem ).not.toHaveBeenCalled();
		expect( listener ).not.toHaveBeenCalled();
	} );

	it( 'falls back when storage reading fails', () => {
		const storage = createMapStorage();
		storage.getItem.mockImplementation( () => { throw new Error( 'blocked' ); } );
		expect( () => createPreferences( storage ) ).not.toThrow();
		expect( createPreferences( storage ).getSpeedUnit() ).toBe( 'kmh' );
	} );

	it( 'keeps the session value when storage writing fails', () => {
		const storage = createMapStorage();
		storage.setItem.mockImplementation( () => { throw new Error( 'quota' ); } );
		const preferences = createPreferences( storage );
		expect( () => preferences.setSpeedUnit( 'mph' ) ).not.toThrow();
		expect( preferences.getSpeedUnit() ).toBe( 'mph' );
	} );

	it( 'stops notifying after unsubscribe', () => {
		const preferences = createPreferences( createMapStorage() );
		const listener = vi.fn();
		const unsubscribe = preferences.subscribe( listener );
		unsubscribe();
		preferences.setSpeedUnit( 'mph' );
		expect( listener ).not.toHaveBeenCalled();
	} );

	it( 'clears all listeners on destroy', () => {
		const preferences = createPreferences( createMapStorage() );
		const listener = vi.fn();
		preferences.subscribe( listener );
		preferences.destroy();
		preferences.setSpeedUnit( 'mph' );
		expect( listener ).not.toHaveBeenCalled();
	} );

	it( 'persists HUD booleans with defaults on / on / off', () => {
		const storage = createMapStorage();
		const preferences = createPreferences( storage );
		expect( preferences.getHudSettings() ).toEqual( {
			ghostEnabled: true,
			splitToastsEnabled: true,
			splitToastsDocked: false,
		} );

		const listener = vi.fn();
		preferences.subscribeSettings( listener );
		preferences.setGhostEnabled( false );
		preferences.setSplitToastsEnabled( false );
		preferences.setSplitToastsDocked( true );

		expect( storage.setItem ).toHaveBeenCalledWith( GHOST_KEY, '0' );
		expect( storage.setItem ).toHaveBeenCalledWith( TOASTS_KEY, '0' );
		expect( storage.setItem ).toHaveBeenCalledWith( DOCK_KEY, '1' );
		expect( preferences.getHudSettings() ).toEqual( {
			ghostEnabled: false,
			splitToastsEnabled: false,
			splitToastsDocked: true,
		} );
		expect( listener ).toHaveBeenCalled();
	} );

	it( 'reloads HUD booleans from storage', () => {
		const preferences = createPreferences( createMapStorage( {
			[ GHOST_KEY ]: '0',
			[ TOASTS_KEY ]: '0',
			[ DOCK_KEY ]: '1',
		} ) );
		expect( preferences.getGhostEnabled() ).toBe( false );
		expect( preferences.getSplitToastsEnabled() ).toBe( false );
		expect( preferences.getSplitToastsDocked() ).toBe( true );
	} );
} );

describe( 'lap split deltas', () => {
	it( 'computes PB and ghost deltas for a finished lap', () => {
		expect( lapDeltaBest( 9.5, 10 ) ).toBeCloseTo( - 0.5 );
		expect( lapDeltaBest( 11, 10 ) ).toBeCloseTo( 1 );
		expect( lapDeltaBest( 10, null ) ).toBeNull();
		expect( lapDeltaGhost( 10.2, [ 3, 7, 10 ] ) ).toBeCloseTo( 0.2 );
		expect( lapDeltaGhost( 10, null ) ).toBeNull();
		expect( formatDelta( lapDeltaBest( 9.5, 10 ) ) ).toBe( '-0.500' );
	} );
} );
