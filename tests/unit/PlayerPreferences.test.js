import { describe, expect, it, vi } from 'vitest';
import { PlayerPreferences } from '../../js/settings/PlayerPreferences.js';
import { formatDelta, lapDeltaBest, lapDeltaGhost } from '../../js/ui/CheckpointToast.js';

const KEY = 'racing.test.settings.speedUnit';
const GHOST_KEY = 'racing.test.settings.ghostEnabled';
const TOASTS_KEY = 'racing.test.settings.splitToastsEnabled';
const DOCK_KEY = 'racing.test.settings.splitToastsDocked';
const LEAD_KEY = 'racing.test.settings.practiceResetLead';
const FX_KEY = 'racing.test.settings.practiceResetFxEnabled';
const COUNTDOWN_KEY = 'racing.test.settings.practiceResetCountdownEnabled';
const VEHICLE_KEY = 'racing.test.settings.playerVehicle';
const FOREST_KEY = 'racing.test.settings.forestTrees';
const QUALITY_KEY = 'racing.test.settings.graphicsQuality';
const MUTE_KEY = 'racing.test.settings.audioMuted';
const MASTER_KEY = 'racing.test.settings.masterVolume';
const SFX_KEY = 'racing.test.settings.sfxVolume';
const ENGINE_KEY = 'racing.test.settings.engineVolume';
const BOT_AUDIO_KEY = 'racing.test.settings.botAudioVolume';
const PERF_DETAILS_KEY = 'racing.test.settings.perfDetailsEnabled';
const REDUCE_RESOLUTION_KEY = 'racing.test.settings.reduceResolution';
const TIRE_MARKS_KEY = 'racing.test.settings.tireMarksEnabled';
const SMOKE_VFX_KEY = 'racing.test.settings.smokeVfxEnabled';
const BOT_OPPONENTS_KEY = 'racing.test.settings.botOpponents';
const BOT_DIFFICULTY_KEY = 'racing.test.settings.botDifficulty';
const GAME_MODE_KEY = 'racing.test.settings.gameMode';
const RACE_LAPS_KEY = 'racing.test.settings.raceLaps';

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
		practiceResetLeadKey: LEAD_KEY,
		practiceResetFxEnabledKey: FX_KEY,
		practiceResetCountdownEnabledKey: COUNTDOWN_KEY,
		playerVehicleKey: VEHICLE_KEY,
		forestTreesKey: FOREST_KEY,
		graphicsQualityKey: QUALITY_KEY,
		audioMutedKey: MUTE_KEY,
		masterVolumeKey: MASTER_KEY,
		sfxVolumeKey: SFX_KEY,
		engineVolumeKey: ENGINE_KEY,
		botAudioVolumeKey: BOT_AUDIO_KEY,
		perfDetailsEnabledKey: PERF_DETAILS_KEY,
		reduceResolutionKey: REDUCE_RESOLUTION_KEY,
		tireMarksEnabledKey: TIRE_MARKS_KEY,
		smokeVfxEnabledKey: SMOKE_VFX_KEY,
		botOpponentsKey: BOT_OPPONENTS_KEY,
		botDifficultyKey: BOT_DIFFICULTY_KEY,
		gameModeKey: GAME_MODE_KEY,
		raceLapsKey: RACE_LAPS_KEY,
	} );
}

function defaultHudSettings( overrides = {} ) {
	return {
		speedUnit: 'kmh',
		ghostEnabled: true,
		splitToastsEnabled: true,
		splitToastsDocked: false,
		practiceResetFxEnabled: true,
		practiceResetCountdownEnabled: true,
		practiceResetLead: 1,
		playerVehicle: 'vehicle-truck-yellow',
		forestTrees: 'classic',
		graphicsQuality: 'auto',
		audioMuted: false,
		masterVolume: 1,
		sfxVolume: 1,
		engineVolume: 1,
		botAudioVolume: 0.6,
		perfDetailsEnabled: false,
		reduceResolution: false,
		botOpponents: 0,
		botDifficulty: 'medium',
		gameMode: 'solo',
		raceLaps: 3,
		tireMarksEnabled: true,
		smokeVfxEnabled: true,
		lastTrackId: 'default',
		lastRacePosition: null,
		...overrides,
	};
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
		const settingsListener = vi.fn();
		preferences.subscribe( listener );
		preferences.subscribeSettings( settingsListener );

		expect( preferences.setSpeedUnit( 'mph' ) ).toBe( 'mph' );
		expect( storage.setItem ).toHaveBeenCalledWith( KEY, 'mph' );
		expect( listener ).toHaveBeenCalledWith( 'mph' );
		expect( settingsListener ).toHaveBeenCalled();
		expect( preferences.getHudSettings().speedUnit ).toBe( 'mph' );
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
		expect( preferences.getHudSettings() ).toEqual( defaultHudSettings() );

		const listener = vi.fn();
		preferences.subscribeSettings( listener );
		preferences.setGhostEnabled( false );
		preferences.setSplitToastsEnabled( false );
		preferences.setSplitToastsDocked( true );
		preferences.setPracticeResetFxEnabled( false );
		preferences.setPracticeResetLead( 0.6 );

		expect( storage.setItem ).toHaveBeenCalledWith( GHOST_KEY, '0' );
		expect( storage.setItem ).toHaveBeenCalledWith( TOASTS_KEY, '0' );
		expect( storage.setItem ).toHaveBeenCalledWith( DOCK_KEY, '1' );
		expect( storage.setItem ).toHaveBeenCalledWith( FX_KEY, '0' );
		expect( storage.setItem ).toHaveBeenCalledWith( LEAD_KEY, '0.6' );
		expect( preferences.getHudSettings() ).toEqual( defaultHudSettings( {
			ghostEnabled: false,
			splitToastsEnabled: false,
			splitToastsDocked: true,
			practiceResetFxEnabled: false,
			practiceResetLead: 0.6,
		} ) );
		expect( listener ).toHaveBeenCalled();
	} );

	it( 'reloads HUD booleans from storage', () => {
		const preferences = createPreferences( createMapStorage( {
			[ GHOST_KEY ]: '0',
			[ TOASTS_KEY ]: '0',
			[ DOCK_KEY ]: '1',
			[ LEAD_KEY ]: '0.7',
			[ FX_KEY ]: '0',
		} ) );
		expect( preferences.getGhostEnabled() ).toBe( false );
		expect( preferences.getSplitToastsEnabled() ).toBe( false );
		expect( preferences.getSplitToastsDocked() ).toBe( true );
		expect( preferences.getPracticeResetLead() ).toBe( 0.7 );
		expect( preferences.getPracticeResetFxEnabled() ).toBe( false );
	} );

	it( 'quantizes practice reset lead to 0.5..1.0 step 0.1', () => {
		const preferences = createPreferences( createMapStorage() );
		expect( preferences.setPracticeResetLead( 0.55 ) ).toBe( 0.6 );
		expect( preferences.setPracticeResetLead( 1.4 ) ).toBe( 1 );
		expect( preferences.setPracticeResetLead( 0.2 ) ).toBe( 0.5 );
	} );

	it.each( [
		[ null, 'vehicle-truck-yellow' ],
		[ 'vehicle-f1-red', 'vehicle-f1-red' ],
		[ 'vehicle-f1-blue', 'vehicle-f1-blue' ],
		[ 'vehicle-sedan', 'vehicle-sedan' ],
		[ 'vehicle-truck-red', 'vehicle-truck-red' ],
		[ 'vehicle-delivery', 'vehicle-delivery' ],
		[ 'vehicle-f1-red-voxel', 'vehicle-truck-yellow' ],
		[ 'vehicle-truck-blue', 'vehicle-truck-yellow' ],
		[ 'not-a-vehicle', 'vehicle-truck-yellow' ],
	] )( 'loads player vehicle %s as %s', ( stored, expected ) => {
		const storage = createMapStorage( stored === null ? {} : { [ VEHICLE_KEY ]: stored } );
		const preferences = createPreferences( storage );
		expect( preferences.getPlayerVehicle() ).toBe( expected );
	} );

	it( 'persists player vehicle and notifies settings subscribers', () => {
		const storage = createMapStorage();
		const preferences = createPreferences( storage );
		const listener = vi.fn();
		preferences.subscribeSettings( listener );

		expect( preferences.setPlayerVehicle( 'vehicle-f1-blue' ) ).toBe( 'vehicle-f1-blue' );
		expect( storage.setItem ).toHaveBeenCalledWith( VEHICLE_KEY, 'vehicle-f1-blue' );
		expect( preferences.getHudSettings().playerVehicle ).toBe( 'vehicle-f1-blue' );
		expect( listener ).toHaveBeenCalled();

		listener.mockClear();
		preferences.setPlayerVehicle( 'vehicle-f1-blue' );
		expect( storage.setItem ).toHaveBeenCalledTimes( 1 );
		expect( listener ).not.toHaveBeenCalled();
	} );

	it.each( [
		[ null, 'classic' ],
		[ 'alt', 'alt' ],
		[ 'classic', 'classic' ],
		[ 'not-a-forest', 'classic' ],
	] )( 'loads forest trees %s as %s', ( stored, expected ) => {
		const storage = createMapStorage( stored === null ? {} : { [ FOREST_KEY ]: stored } );
		const preferences = createPreferences( storage );
		expect( preferences.getForestTrees() ).toBe( expected );
	} );

	it( 'persists forest trees and notifies settings subscribers', () => {
		const storage = createMapStorage();
		const preferences = createPreferences( storage );
		const listener = vi.fn();
		preferences.subscribeSettings( listener );

		expect( preferences.setForestTrees( 'alt' ) ).toBe( 'alt' );
		expect( storage.setItem ).toHaveBeenCalledWith( FOREST_KEY, 'alt' );
		expect( preferences.getHudSettings().forestTrees ).toBe( 'alt' );
		expect( listener ).toHaveBeenCalled();

		listener.mockClear();
		preferences.setForestTrees( 'alt' );
		expect( storage.setItem ).toHaveBeenCalledTimes( 1 );
		expect( listener ).not.toHaveBeenCalled();
	} );

	it.each( [
		[ null, 'auto' ],
		[ 'superLow', 'superLow' ],
		[ 'low', 'low' ],
		[ 'high', 'high' ],
		[ 'not-a-quality', 'auto' ],
	] )( 'loads graphics quality %s as %s', ( stored, expected ) => {
		const storage = createMapStorage( stored === null ? {} : { [ QUALITY_KEY ]: stored } );
		const preferences = createPreferences( storage );
		expect( preferences.getGraphicsQuality() ).toBe( expected );
	} );

	it( 'persists graphics quality and notifies settings subscribers', () => {
		const storage = createMapStorage();
		const preferences = createPreferences( storage );
		const listener = vi.fn();
		preferences.subscribeSettings( listener );

		expect( preferences.setGraphicsQuality( 'low' ) ).toBe( 'low' );
		expect( storage.setItem ).toHaveBeenCalledWith( QUALITY_KEY, 'low' );
		expect( preferences.getHudSettings().graphicsQuality ).toBe( 'low' );
		expect( listener ).toHaveBeenCalled();

		listener.mockClear();
		preferences.setGraphicsQuality( 'low' );
		expect( storage.setItem ).toHaveBeenCalledTimes( 1 );
		expect( listener ).not.toHaveBeenCalled();
	} );

	it( 'selecting superLow disables tire marks, smoke, and enables lower resolution', () => {
		const storage = createMapStorage();
		const preferences = createPreferences( storage );
		expect( preferences.getTireMarksEnabled() ).toBe( true );
		expect( preferences.getSmokeVfxEnabled() ).toBe( true );
		expect( preferences.getReduceResolution() ).toBe( false );

		expect( preferences.setGraphicsQuality( 'superLow' ) ).toBe( 'superLow' );
		expect( preferences.getTireMarksEnabled() ).toBe( false );
		expect( preferences.getSmokeVfxEnabled() ).toBe( false );
		expect( preferences.getReduceResolution() ).toBe( true );
		expect( storage.setItem ).toHaveBeenCalledWith( TIRE_MARKS_KEY, '0' );
		expect( storage.setItem ).toHaveBeenCalledWith( SMOKE_VFX_KEY, '0' );
		expect( storage.setItem ).toHaveBeenCalledWith( REDUCE_RESOLUTION_KEY, '1' );
	} );

	it( 'persists audio mix prefs and notifies settings subscribers', () => {
		const storage = createMapStorage();
		const preferences = createPreferences( storage );
		const listener = vi.fn();
		preferences.subscribeSettings( listener );

		expect( preferences.setAudioMuted( true ) ).toBe( true );
		expect( preferences.setMasterVolume( 0.5 ) ).toBe( 0.5 );
		expect( preferences.setSfxVolume( 0.25 ) ).toBe( 0.25 );
		expect( preferences.setEngineVolume( 0.75 ) ).toBe( 0.75 );
		expect( preferences.setBotAudioVolume( 0.4 ) ).toBe( 0.4 );

		expect( storage.setItem ).toHaveBeenCalledWith( MUTE_KEY, '1' );
		expect( storage.setItem ).toHaveBeenCalledWith( MASTER_KEY, '0.5' );
		expect( storage.setItem ).toHaveBeenCalledWith( SFX_KEY, '0.25' );
		expect( storage.setItem ).toHaveBeenCalledWith( ENGINE_KEY, '0.75' );
		expect( storage.setItem ).toHaveBeenCalledWith( BOT_AUDIO_KEY, '0.4' );
		expect( preferences.getHudSettings() ).toEqual( defaultHudSettings( {
			audioMuted: true,
			masterVolume: 0.5,
			sfxVolume: 0.25,
			engineVolume: 0.75,
			botAudioVolume: 0.4,
		} ) );
		expect( listener ).toHaveBeenCalled();
	} );

	it.each( [
		[ null, 1 ],
		[ '0.4', 0.4 ],
		[ '2', 1 ],
		[ '-1', 0 ],
		[ 'nope', 1 ],
	] )( 'loads master volume %s as %s', ( stored, expected ) => {
		const storage = createMapStorage( stored === null ? {} : { [ MASTER_KEY ]: stored } );
		const preferences = createPreferences( storage );
		expect( preferences.getMasterVolume() ).toBe( expected );
	} );

	it( 'reloads audio muted from storage', () => {
		const preferences = createPreferences( createMapStorage( {
			[ MUTE_KEY ]: '1',
			[ SFX_KEY ]: '0.2',
			[ ENGINE_KEY ]: '0.8',
		} ) );
		expect( preferences.getAudioMuted() ).toBe( true );
		expect( preferences.getSfxVolume() ).toBe( 0.2 );
		expect( preferences.getEngineVolume() ).toBe( 0.8 );
	} );

	it( 'persists perf details toggle (default off)', () => {
		const storage = createMapStorage();
		const preferences = createPreferences( storage );
		expect( preferences.getPerfDetailsEnabled() ).toBe( false );
		const listener = vi.fn();
		preferences.subscribeSettings( listener );
		expect( preferences.setPerfDetailsEnabled( true ) ).toBe( true );
		expect( storage.setItem ).toHaveBeenCalledWith( PERF_DETAILS_KEY, '1' );
		expect( preferences.getHudSettings().perfDetailsEnabled ).toBe( true );
		expect( listener ).toHaveBeenCalled();
	} );

	it( 'persists lower resolution toggle (default off)', () => {
		const storage = createMapStorage();
		const preferences = createPreferences( storage );
		expect( preferences.getReduceResolution() ).toBe( false );
		const listener = vi.fn();
		preferences.subscribeSettings( listener );
		expect( preferences.setReduceResolution( true ) ).toBe( true );
		expect( storage.setItem ).toHaveBeenCalledWith( REDUCE_RESOLUTION_KEY, '1' );
		expect( preferences.getHudSettings().reduceResolution ).toBe( true );
		expect( listener ).toHaveBeenCalled();
	} );

	it( 'persists tire marks and drift smoke toggles (default on)', () => {
		const storage = createMapStorage();
		const preferences = createPreferences( storage );
		expect( preferences.getTireMarksEnabled() ).toBe( true );
		expect( preferences.getSmokeVfxEnabled() ).toBe( true );
		const listener = vi.fn();
		preferences.subscribeSettings( listener );
		expect( preferences.setTireMarksEnabled( false ) ).toBe( false );
		expect( preferences.setSmokeVfxEnabled( false ) ).toBe( false );
		expect( storage.setItem ).toHaveBeenCalledWith( TIRE_MARKS_KEY, '0' );
		expect( storage.setItem ).toHaveBeenCalledWith( SMOKE_VFX_KEY, '0' );
		expect( preferences.getHudSettings() ).toEqual( defaultHudSettings( {
			tireMarksEnabled: false,
			smokeVfxEnabled: false,
		} ) );
		expect( listener ).toHaveBeenCalled();
	} );

	it( 'persists practice reset countdown toggle (default on)', () => {
		const storage = createMapStorage();
		const preferences = createPreferences( storage );
		expect( preferences.getPracticeResetCountdownEnabled() ).toBe( true );
		const listener = vi.fn();
		preferences.subscribeSettings( listener );
		expect( preferences.setPracticeResetCountdownEnabled( false ) ).toBe( false );
		expect( storage.setItem ).toHaveBeenCalledWith( COUNTDOWN_KEY, '0' );
		expect( preferences.getHudSettings().practiceResetCountdownEnabled ).toBe( false );
		expect( listener ).toHaveBeenCalled();
	} );

	it( 'persists bot count and difficulty as driver settings', () => {
		const storage = createMapStorage();
		const preferences = createPreferences( storage );
		const listener = vi.fn();
		preferences.subscribeSettings( listener );
		expect( preferences.setBotOpponents( 3 ) ).toBe( 3 );
		expect( preferences.setBotDifficulty( 'hard' ) ).toBe( 'hard' );
		expect( storage.setItem ).toHaveBeenCalledWith( BOT_OPPONENTS_KEY, '3' );
		expect( storage.setItem ).toHaveBeenCalledWith( BOT_DIFFICULTY_KEY, 'hard' );
		expect( preferences.getHudSettings() ).toEqual( defaultHudSettings( {
			botOpponents: 3,
			botDifficulty: 'hard',
		} ) );
		expect( listener ).toHaveBeenCalled();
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
