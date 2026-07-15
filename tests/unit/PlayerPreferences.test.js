import { describe, expect, it, vi } from 'vitest';
import { PlayerPreferences } from '../../js/settings/PlayerPreferences.js';

const KEY = 'racing.test.settings.speedUnit';

function createStorage( initialValue = null ) {
	let value = initialValue;
	return {
		getItem: vi.fn( () => value ),
		setItem: vi.fn( ( _key, nextValue ) => { value = nextValue; } ),
	};
}

function createPreferences( storage ) {
	return new PlayerPreferences( { storage, speedUnitKey: KEY } );
}

describe( 'PlayerPreferences', () => {
	it.each( [
		[ null, 'kmh' ],
		[ 'kmh', 'kmh' ],
		[ 'mph', 'mph' ],
		[ 'invalid-value', 'kmh' ],
	] )( 'loads %s as %s', ( stored, expected ) => {
		const preferences = createPreferences( createStorage( stored ) );
		expect( preferences.getSpeedUnit() ).toBe( expected );
	} );

	it( 'writes exactly the selected unit and notifies subscribers', () => {
		const storage = createStorage();
		const preferences = createPreferences( storage );
		const listener = vi.fn();
		preferences.subscribe( listener );

		expect( preferences.setSpeedUnit( 'mph' ) ).toBe( 'mph' );
		expect( storage.setItem ).toHaveBeenCalledWith( KEY, 'mph' );
		expect( listener ).toHaveBeenCalledWith( 'mph' );
	} );

	it( 'toggles both directions', () => {
		const preferences = createPreferences( createStorage() );
		expect( preferences.toggleSpeedUnit() ).toBe( 'mph' );
		expect( preferences.toggleSpeedUnit() ).toBe( 'kmh' );
	} );

	it( 'does not write or notify when the normalized value is unchanged', () => {
		const storage = createStorage( 'mph' );
		const preferences = createPreferences( storage );
		const listener = vi.fn();
		preferences.subscribe( listener );

		preferences.setSpeedUnit( 'mph' );
		expect( storage.setItem ).not.toHaveBeenCalled();
		expect( listener ).not.toHaveBeenCalled();
	} );

	it( 'falls back when storage reading fails', () => {
		const storage = createStorage();
		storage.getItem.mockImplementation( () => { throw new Error( 'blocked' ); } );
		expect( () => createPreferences( storage ) ).not.toThrow();
		expect( createPreferences( storage ).getSpeedUnit() ).toBe( 'kmh' );
	} );

	it( 'keeps the session value when storage writing fails', () => {
		const storage = createStorage();
		storage.setItem.mockImplementation( () => { throw new Error( 'quota' ); } );
		const preferences = createPreferences( storage );
		expect( () => preferences.setSpeedUnit( 'mph' ) ).not.toThrow();
		expect( preferences.getSpeedUnit() ).toBe( 'mph' );
	} );

	it( 'stops notifying after unsubscribe', () => {
		const preferences = createPreferences( createStorage() );
		const listener = vi.fn();
		const unsubscribe = preferences.subscribe( listener );
		unsubscribe();
		preferences.setSpeedUnit( 'mph' );
		expect( listener ).not.toHaveBeenCalled();
	} );

	it( 'clears all listeners on destroy', () => {
		const preferences = createPreferences( createStorage() );
		const listener = vi.fn();
		preferences.subscribe( listener );
		preferences.destroy();
		preferences.setSpeedUnit( 'mph' );
		expect( listener ).not.toHaveBeenCalled();
	} );
} );
