import { DEFAULT_SPEED_UNIT, SPEED_UNITS, normalizeSpeedUnit } from '../ui/SpeedUnits.js';
import {
	PRACTICE_RESET_LEAD_SECONDS,
	normalizePracticeResetLead,
} from '../GhostPlayer.js';
import {
	DEFAULT_PLAYER_VEHICLE,
	normalizePlayerVehicle,
} from './PlayerVehicles.js';
import {
	DEFAULT_FOREST_TREES,
	normalizeForestTrees,
} from './ForestTrees.js';
import {
	DEFAULT_GRAPHICS_QUALITY,
	normalizeGraphicsQuality,
} from './GraphicsQuality.js';
import { normalizeOpponentCount } from '../ai/config/BotConfig.js';
import {
	DEFAULT_BOT_DIFFICULTY,
	normalizeBotDifficulty,
} from '../ai/config/BotDifficultyProfiles.js';
import {
	DEFAULT_GAME_MODE,
	DEFAULT_RACE_LAPS,
	normalizeGameMode,
	normalizeRaceLaps,
} from '../race/GameMode.js';
import { isValidTrackId } from '../maps/TrackValidator.js';

const DEFAULT_SPEED_UNIT_KEY = 'racing.settings.speedUnit';
const DEFAULT_GHOST_KEY = 'racing.settings.ghostEnabled';
const DEFAULT_SPLIT_TOASTS_KEY = 'racing.settings.splitToastsEnabled';
const DEFAULT_SPLIT_DOCK_KEY = 'racing.settings.splitToastsDocked';
const DEFAULT_PRACTICE_RESET_LEAD_KEY = 'racing.settings.practiceResetLead';
const DEFAULT_PRACTICE_RESET_FX_KEY = 'racing.settings.practiceResetFxEnabled';
const DEFAULT_PRACTICE_RESET_COUNTDOWN_KEY = 'racing.settings.practiceResetCountdownEnabled';
const DEFAULT_PLAYER_VEHICLE_KEY = 'racing.settings.playerVehicle';
const DEFAULT_FOREST_TREES_KEY = 'racing.settings.forestTrees';
const DEFAULT_GRAPHICS_QUALITY_KEY = 'racing.settings.graphicsQuality';
const DEFAULT_AUDIO_MUTED_KEY = 'racing.settings.audioMuted';
const DEFAULT_MASTER_VOLUME_KEY = 'racing.settings.masterVolume';
const DEFAULT_SFX_VOLUME_KEY = 'racing.settings.sfxVolume';
const DEFAULT_ENGINE_VOLUME_KEY = 'racing.settings.engineVolume';
const DEFAULT_BOT_AUDIO_VOLUME_KEY = 'racing.settings.botAudioVolume';
const DEFAULT_PERF_DETAILS_KEY = 'racing.settings.perfDetailsEnabled';
const DEFAULT_REDUCE_RESOLUTION_KEY = 'racing.settings.reduceResolution';
const DEFAULT_TIRE_MARKS_KEY = 'racing.settings.tireMarksEnabled';
const DEFAULT_SMOKE_VFX_KEY = 'racing.settings.smokeVfxEnabled';
const DEFAULT_BOT_OPPONENTS_KEY = 'racing.settings.botOpponents';
const DEFAULT_BOT_DIFFICULTY_KEY = 'racing.settings.botDifficulty';
const DEFAULT_GAME_MODE_KEY = 'racing.settings.gameMode';
const DEFAULT_RACE_LAPS_KEY = 'racing.settings.raceLaps';
const DEFAULT_LAST_TRACK_KEY = 'racing.settings.lastTrackId';
const DEFAULT_LAST_RACE_POSITION_KEY = 'racing.settings.lastRacePosition';
const DEFAULT_RACE_BEST_POS_PREFIX = 'racing.raceBestPos.';

const DEFAULT_VOLUME = 1;
const DEFAULT_BOT_AUDIO_VOLUME = 0.6;

/**
 * @param {string | null | undefined} raw
 * @param {boolean} fallback
 * @returns {boolean}
 */
function parseBool( raw, fallback ) {
	if ( raw === null || raw === undefined ) return fallback;
	if ( raw === '1' || raw === 'true' ) return true;
	if ( raw === '0' || raw === 'false' ) return false;
	return fallback;
}

/**
 * @param {boolean} value
 * @returns {string}
 */
function encodeBool( value ) {
	return value ? '1' : '0';
}

/**
 * @param {unknown} value
 * @param {number} [fallback]
 * @returns {number}
 */
export function normalizeVolume( value, fallback = DEFAULT_VOLUME ) {
	if ( value === null || value === undefined || value === '' ) return fallback;
	const n = typeof value === 'number' ? value : Number( value );
	if ( ! Number.isFinite( n ) ) return fallback;
	return Math.min( 1, Math.max( 0, n ) );
}

export class PlayerPreferences {

	/**
	 * @param {{
	 *   storage?: { getItem(key: string): string | null, setItem(key: string, value: string): void } | null,
	 *   speedUnitKey?: string,
	 *   ghostEnabledKey?: string,
	 *   splitToastsEnabledKey?: string,
	 *   splitToastsDockedKey?: string,
	 *   practiceResetLeadKey?: string,
	 *   practiceResetFxEnabledKey?: string,
	 *   practiceResetCountdownEnabledKey?: string,
	 *   playerVehicleKey?: string,
	 *   forestTreesKey?: string,
	 *   graphicsQualityKey?: string,
	 *   audioMutedKey?: string,
	 *   masterVolumeKey?: string,
	 *   sfxVolumeKey?: string,
	 *   engineVolumeKey?: string,
	 *   botAudioVolumeKey?: string,
	 *   perfDetailsEnabledKey?: string,
	 *   reduceResolutionKey?: string,
	 *   tireMarksEnabledKey?: string,
	 *   smokeVfxEnabledKey?: string,
	 *   botOpponentsKey?: string,
	 *   botDifficultyKey?: string,
	 *   gameModeKey?: string,
	 *   raceLapsKey?: string,
	 *   lastTrackIdKey?: string,
	 *   lastRacePositionKey?: string,
	 *   raceBestPosPrefix?: string,
	 * }} [options]
	 */
	constructor( options = {} ) {
		this._storage = options.storage ?? null;
		this._speedUnitKey = options.speedUnitKey ?? DEFAULT_SPEED_UNIT_KEY;
		this._ghostEnabledKey = options.ghostEnabledKey ?? DEFAULT_GHOST_KEY;
		this._splitToastsEnabledKey = options.splitToastsEnabledKey ?? DEFAULT_SPLIT_TOASTS_KEY;
		this._splitToastsDockedKey = options.splitToastsDockedKey ?? DEFAULT_SPLIT_DOCK_KEY;
		this._practiceResetLeadKey = options.practiceResetLeadKey ?? DEFAULT_PRACTICE_RESET_LEAD_KEY;
		this._practiceResetFxEnabledKey = options.practiceResetFxEnabledKey ?? DEFAULT_PRACTICE_RESET_FX_KEY;
		this._practiceResetCountdownEnabledKey = options.practiceResetCountdownEnabledKey ?? DEFAULT_PRACTICE_RESET_COUNTDOWN_KEY;
		this._playerVehicleKey = options.playerVehicleKey ?? DEFAULT_PLAYER_VEHICLE_KEY;
		this._forestTreesKey = options.forestTreesKey ?? DEFAULT_FOREST_TREES_KEY;
		this._graphicsQualityKey = options.graphicsQualityKey ?? DEFAULT_GRAPHICS_QUALITY_KEY;
		this._audioMutedKey = options.audioMutedKey ?? DEFAULT_AUDIO_MUTED_KEY;
		this._masterVolumeKey = options.masterVolumeKey ?? DEFAULT_MASTER_VOLUME_KEY;
		this._sfxVolumeKey = options.sfxVolumeKey ?? DEFAULT_SFX_VOLUME_KEY;
		this._engineVolumeKey = options.engineVolumeKey ?? DEFAULT_ENGINE_VOLUME_KEY;
		this._botAudioVolumeKey = options.botAudioVolumeKey ?? DEFAULT_BOT_AUDIO_VOLUME_KEY;
		this._perfDetailsEnabledKey = options.perfDetailsEnabledKey ?? DEFAULT_PERF_DETAILS_KEY;
		this._reduceResolutionKey = options.reduceResolutionKey ?? DEFAULT_REDUCE_RESOLUTION_KEY;
		this._tireMarksEnabledKey = options.tireMarksEnabledKey ?? DEFAULT_TIRE_MARKS_KEY;
		this._smokeVfxEnabledKey = options.smokeVfxEnabledKey ?? DEFAULT_SMOKE_VFX_KEY;
		this._botOpponentsKey = options.botOpponentsKey ?? DEFAULT_BOT_OPPONENTS_KEY;
		this._botDifficultyKey = options.botDifficultyKey ?? DEFAULT_BOT_DIFFICULTY_KEY;
		this._gameModeKey = options.gameModeKey ?? DEFAULT_GAME_MODE_KEY;
		this._raceLapsKey = options.raceLapsKey ?? DEFAULT_RACE_LAPS_KEY;
		this._lastTrackIdKey = options.lastTrackIdKey ?? DEFAULT_LAST_TRACK_KEY;
		this._lastRacePositionKey = options.lastRacePositionKey ?? DEFAULT_LAST_RACE_POSITION_KEY;
		this._raceBestPosPrefix = options.raceBestPosPrefix ?? DEFAULT_RACE_BEST_POS_PREFIX;
		/** @type {Set<(unit: 'kmh' | 'mph') => void>} */
		this._listeners = new Set();
		/** @type {Set<(settings: ReturnType<PlayerPreferences['getHudSettings']>) => void>} */
		this._settingsListeners = new Set();
		this._speedUnit = this._loadSpeedUnit();
		this._ghostEnabled = this._loadBool( this._ghostEnabledKey, true );
		this._splitToastsEnabled = this._loadBool( this._splitToastsEnabledKey, true );
		this._splitToastsDocked = this._loadBool( this._splitToastsDockedKey, false );
		this._practiceResetFxEnabled = this._loadBool( this._practiceResetFxEnabledKey, true );
		this._practiceResetCountdownEnabled = this._loadBool( this._practiceResetCountdownEnabledKey, true );
		this._practiceResetLead = this._loadPracticeResetLead();
		this._playerVehicle = this._loadPlayerVehicle();
		this._forestTrees = this._loadForestTrees();
		this._graphicsQuality = this._loadGraphicsQuality();
		this._audioMuted = this._loadBool( this._audioMutedKey, false );
		this._masterVolume = this._loadVolume( this._masterVolumeKey );
		this._sfxVolume = this._loadVolume( this._sfxVolumeKey );
		this._engineVolume = this._loadVolume( this._engineVolumeKey );
		this._botAudioVolume = this._loadVolume( this._botAudioVolumeKey, DEFAULT_BOT_AUDIO_VOLUME );
		this._perfDetailsEnabled = this._loadBool( this._perfDetailsEnabledKey, false );
		this._reduceResolution = this._loadBool( this._reduceResolutionKey, false );
		this._tireMarksEnabled = this._loadBool( this._tireMarksEnabledKey, true );
		this._smokeVfxEnabled = this._loadBool( this._smokeVfxEnabledKey, true );
		this._botOpponents = this._loadBotOpponents();
		this._botDifficulty = this._loadBotDifficulty();
		this._gameMode = this._loadGameMode();
		this._raceLaps = this._loadRaceLaps();
		this._lastTrackId = this._loadLastTrackId();
		this._lastRacePosition = this._loadPosition( this._lastRacePositionKey );
	}

	getLastTrackId() {
		return this._lastTrackId;
	}

	/** @param {unknown} trackId */
	setLastTrackId( trackId ) {
		const next = typeof trackId === 'string' && isValidTrackId( trackId ) && trackId !== '__draft__'
			? trackId
			: this._lastTrackId;
		if ( next === this._lastTrackId ) return next;
		this._lastTrackId = next;
		try {
			this._storage?.setItem( this._lastTrackIdKey, next );
		} catch { /* keep in memory */ }
		this._notifySettings();
		return next;
	}

	/**
	 * Most recent race finishing position (any track), for the lobby status bar.
	 * @returns {number | null}
	 */
	getLastRacePosition() {
		return this._lastRacePosition;
	}

	/**
	 * Best (lowest) finishing position ever recorded on a track.
	 * @param {string} trackId
	 * @returns {number | null}
	 */
	getTrackBestRacePosition( trackId ) {
		return this._loadPosition( this._raceBestPosPrefix + String( trackId || 'default' ) );
	}

	/**
	 * Record a race finish: updates last position globally and best-per-track.
	 * @param {string} trackId
	 * @param {unknown} position
	 * @returns {number | null} position stored (null when invalid)
	 */
	recordRacePosition( trackId, position ) {
		const pos = this._normalizePosition( position );
		if ( pos === null ) return null;
		this._lastRacePosition = pos;
		try {
			this._storage?.setItem( this._lastRacePositionKey, String( pos ) );
			const key = this._raceBestPosPrefix + String( trackId || 'default' );
			const best = this._loadPosition( key );
			if ( best === null || pos < best ) this._storage?.setItem( key, String( pos ) );
		} catch { /* keep in memory */ }
		this._notifySettings();
		return pos;
	}

	getSpeedUnit() {
		return this._speedUnit;
	}

	/** @param {unknown} unit */
	setSpeedUnit( unit ) {
		const nextUnit = normalizeSpeedUnit( unit );
		if ( nextUnit === this._speedUnit ) return this._speedUnit;

		this._speedUnit = nextUnit;
		try {
			this._storage?.setItem( this._speedUnitKey, nextUnit );
		} catch { /* Preference remains available in memory for this session. */ }

		for ( const listener of this._listeners ) {
			listener( nextUnit );
		}
		this._notifySettings();

		return nextUnit;
	}

	toggleSpeedUnit() {
		return this.setSpeedUnit(
			this._speedUnit === SPEED_UNITS.KMH ? SPEED_UNITS.MPH : SPEED_UNITS.KMH,
		);
	}

	getGhostEnabled() {
		return this._ghostEnabled;
	}

	/** @param {boolean} enabled */
	setGhostEnabled( enabled ) {
		return this._setBool( 'ghostEnabled', Boolean( enabled ), this._ghostEnabledKey );
	}

	getSplitToastsEnabled() {
		return this._splitToastsEnabled;
	}

	/** @param {boolean} enabled */
	setSplitToastsEnabled( enabled ) {
		return this._setBool( 'splitToastsEnabled', Boolean( enabled ), this._splitToastsEnabledKey );
	}

	getSplitToastsDocked() {
		return this._splitToastsDocked;
	}

	/** @param {boolean} docked */
	setSplitToastsDocked( docked ) {
		return this._setBool( 'splitToastsDocked', Boolean( docked ), this._splitToastsDockedKey );
	}

	getPracticeResetFxEnabled() {
		return this._practiceResetFxEnabled;
	}

	/** @param {boolean} enabled */
	setPracticeResetFxEnabled( enabled ) {
		return this._setBool( 'practiceResetFxEnabled', Boolean( enabled ), this._practiceResetFxEnabledKey );
	}

	getPracticeResetCountdownEnabled() {
		return this._practiceResetCountdownEnabled;
	}

	/** @param {boolean} enabled */
	setPracticeResetCountdownEnabled( enabled ) {
		return this._setBool( 'practiceResetCountdownEnabled', Boolean( enabled ), this._practiceResetCountdownEnabledKey );
	}

	getPracticeResetLead() {
		return this._practiceResetLead;
	}

	/** @param {unknown} seconds */
	setPracticeResetLead( seconds ) {
		const next = normalizePracticeResetLead( seconds );
		if ( next === this._practiceResetLead ) return next;
		this._practiceResetLead = next;
		try {
			this._storage?.setItem( this._practiceResetLeadKey, String( next ) );
		} catch { /* keep in memory */ }
		this._notifySettings();
		return next;
	}

	getPlayerVehicle() {
		return this._playerVehicle;
	}

	/** @param {unknown} vehicleId */
	setPlayerVehicle( vehicleId ) {
		const next = normalizePlayerVehicle( vehicleId );
		if ( next === this._playerVehicle ) return next;
		this._playerVehicle = next;
		try {
			this._storage?.setItem( this._playerVehicleKey, next );
		} catch { /* keep in memory */ }
		this._notifySettings();
		return next;
	}

	getForestTrees() {
		return this._forestTrees;
	}

	/** @param {unknown} forestTrees */
	setForestTrees( forestTrees ) {
		const next = normalizeForestTrees( forestTrees );
		if ( next === this._forestTrees ) return next;
		this._forestTrees = next;
		try {
			this._storage?.setItem( this._forestTreesKey, next );
		} catch { /* keep in memory */ }
		this._notifySettings();
		return next;
	}

	getGraphicsQuality() {
		return this._graphicsQuality;
	}

	/** @param {unknown} quality */
	setGraphicsQuality( quality ) {
		const next = normalizeGraphicsQuality( quality );
		if ( next === this._graphicsQuality ) return next;
		this._graphicsQuality = next;
		try {
			this._storage?.setItem( this._graphicsQualityKey, next );
		} catch { /* keep in memory */ }
		if ( next === 'superLow' ) {
			this.setTireMarksEnabled( false );
			this.setSmokeVfxEnabled( false );
			this.setReduceResolution( true );
		}
		this._notifySettings();
		return next;
	}

	getAudioMuted() {
		return this._audioMuted;
	}

	/** @param {boolean} muted */
	setAudioMuted( muted ) {
		return this._setBool( 'audioMuted', Boolean( muted ), this._audioMutedKey );
	}

	getMasterVolume() {
		return this._masterVolume;
	}

	/** @param {unknown} volume */
	setMasterVolume( volume ) {
		return this._setVolume( 'masterVolume', volume, this._masterVolumeKey );
	}

	getSfxVolume() {
		return this._sfxVolume;
	}

	/** @param {unknown} volume */
	setSfxVolume( volume ) {
		return this._setVolume( 'sfxVolume', volume, this._sfxVolumeKey );
	}

	getEngineVolume() {
		return this._engineVolume;
	}

	/** @param {unknown} volume */
	setEngineVolume( volume ) {
		return this._setVolume( 'engineVolume', volume, this._engineVolumeKey );
	}

	getBotAudioVolume() {
		return this._botAudioVolume;
	}

	/** @param {unknown} volume */
	setBotAudioVolume( volume ) {
		return this._setVolume( 'botAudioVolume', volume, this._botAudioVolumeKey );
	}

	getPerfDetailsEnabled() {
		return this._perfDetailsEnabled;
	}

	/** @param {boolean} enabled */
	setPerfDetailsEnabled( enabled ) {
		return this._setBool( 'perfDetailsEnabled', Boolean( enabled ), this._perfDetailsEnabledKey );
	}

	getReduceResolution() {
		return this._reduceResolution;
	}

	/** @param {boolean} enabled */
	setReduceResolution( enabled ) {
		return this._setBool( 'reduceResolution', Boolean( enabled ), this._reduceResolutionKey );
	}

	getTireMarksEnabled() {
		return this._tireMarksEnabled;
	}

	/** @param {boolean} enabled */
	setTireMarksEnabled( enabled ) {
		return this._setBool( 'tireMarksEnabled', Boolean( enabled ), this._tireMarksEnabledKey );
	}

	getSmokeVfxEnabled() {
		return this._smokeVfxEnabled;
	}

	/** @param {boolean} enabled */
	setSmokeVfxEnabled( enabled ) {
		return this._setBool( 'smokeVfxEnabled', Boolean( enabled ), this._smokeVfxEnabledKey );
	}

	getBotOpponents() {
		return this._botOpponents;
	}

	/** @param {unknown} value */
	setBotOpponents( value ) {
		const next = normalizeOpponentCount( value );
		if ( next === this._botOpponents ) return next;
		this._botOpponents = next;
		try {
			this._storage?.setItem( this._botOpponentsKey, String( next ) );
		} catch { /* keep in memory */ }
		this._notifySettings();
		return next;
	}

	getBotDifficulty() {
		return this._botDifficulty;
	}

	/** @param {unknown} value */
	setBotDifficulty( value ) {
		const next = normalizeBotDifficulty( value );
		if ( next === this._botDifficulty ) return next;
		this._botDifficulty = next;
		try {
			this._storage?.setItem( this._botDifficultyKey, next );
		} catch { /* keep in memory */ }
		this._notifySettings();
		return next;
	}

	getGameMode() {
		return this._gameMode;
	}

	/** @param {unknown} value */
	setGameMode( value ) {
		const next = normalizeGameMode( value );
		if ( next === this._gameMode ) return next;
		this._gameMode = next;
		try {
			this._storage?.setItem( this._gameModeKey, next );
		} catch { /* keep in memory */ }
		this._notifySettings();
		return next;
	}

	getRaceLaps() {
		return this._raceLaps;
	}

	/** @param {unknown} value */
	setRaceLaps( value ) {
		const next = normalizeRaceLaps( value );
		if ( next === this._raceLaps ) return next;
		this._raceLaps = next;
		try {
			this._storage?.setItem( this._raceLapsKey, String( next ) );
		} catch { /* keep in memory */ }
		this._notifySettings();
		return next;
	}

	getHudSettings() {
		return {
			speedUnit: this._speedUnit,
			ghostEnabled: this._ghostEnabled,
			splitToastsEnabled: this._splitToastsEnabled,
			splitToastsDocked: this._splitToastsDocked,
			practiceResetFxEnabled: this._practiceResetFxEnabled,
			practiceResetCountdownEnabled: this._practiceResetCountdownEnabled,
			practiceResetLead: this._practiceResetLead,
			playerVehicle: this._playerVehicle,
			forestTrees: this._forestTrees,
			graphicsQuality: this._graphicsQuality,
			audioMuted: this._audioMuted,
			masterVolume: this._masterVolume,
			sfxVolume: this._sfxVolume,
			engineVolume: this._engineVolume,
			botAudioVolume: this._botAudioVolume,
			perfDetailsEnabled: this._perfDetailsEnabled,
			reduceResolution: this._reduceResolution,
			tireMarksEnabled: this._tireMarksEnabled,
			smokeVfxEnabled: this._smokeVfxEnabled,
			botOpponents: this._botOpponents,
			botDifficulty: this._botDifficulty,
			gameMode: this._gameMode,
			raceLaps: this._raceLaps,
			lastTrackId: this._lastTrackId,
			lastRacePosition: this._lastRacePosition,
		};
	}

	/** @param {(unit: 'kmh' | 'mph') => void} listener */
	subscribe( listener ) {
		if ( typeof listener !== 'function' ) return () => {};
		this._listeners.add( listener );
		return () => this._listeners.delete( listener );
	}

	/** @param {(settings: ReturnType<PlayerPreferences['getHudSettings']>) => void} listener */
	subscribeSettings( listener ) {
		if ( typeof listener !== 'function' ) return () => {};
		this._settingsListeners.add( listener );
		return () => this._settingsListeners.delete( listener );
	}

	destroy() {
		this._listeners.clear();
		this._settingsListeners.clear();
		this._storage = null;
	}

	_loadSpeedUnit() {
		try {
			return normalizeSpeedUnit( this._storage?.getItem( this._speedUnitKey ) );
		} catch {
			return DEFAULT_SPEED_UNIT;
		}
	}

	_loadPracticeResetLead() {
		try {
			return normalizePracticeResetLead( this._storage?.getItem( this._practiceResetLeadKey ) );
		} catch {
			return PRACTICE_RESET_LEAD_SECONDS;
		}
	}

	_loadPlayerVehicle() {
		try {
			return normalizePlayerVehicle( this._storage?.getItem( this._playerVehicleKey ) );
		} catch {
			return DEFAULT_PLAYER_VEHICLE;
		}
	}

	_loadForestTrees() {
		try {
			return normalizeForestTrees( this._storage?.getItem( this._forestTreesKey ) );
		} catch {
			return DEFAULT_FOREST_TREES;
		}
	}

	_loadGraphicsQuality() {
		try {
			return normalizeGraphicsQuality( this._storage?.getItem( this._graphicsQualityKey ) );
		} catch {
			return DEFAULT_GRAPHICS_QUALITY;
		}
	}

	_loadBotOpponents() {
		try {
			return normalizeOpponentCount( this._storage?.getItem( this._botOpponentsKey ) );
		} catch {
			return 0;
		}
	}

	_loadBotDifficulty() {
		try {
			return normalizeBotDifficulty( this._storage?.getItem( this._botDifficultyKey ) );
		} catch {
			return DEFAULT_BOT_DIFFICULTY;
		}
	}

	_loadGameMode() {
		try {
			return normalizeGameMode( this._storage?.getItem( this._gameModeKey ) );
		} catch {
			return DEFAULT_GAME_MODE;
		}
	}

	_loadRaceLaps() {
		try {
			return normalizeRaceLaps( this._storage?.getItem( this._raceLapsKey ) );
		} catch {
			return DEFAULT_RACE_LAPS;
		}
	}

	_loadLastTrackId() {
		try {
			const raw = this._storage?.getItem( this._lastTrackIdKey );
			return typeof raw === 'string' && isValidTrackId( raw ) ? raw : 'default';
		} catch {
			return 'default';
		}
	}

	/**
	 * @param {unknown} value
	 * @returns {number | null}
	 */
	_normalizePosition( value ) {
		const n = Number( value );
		if ( ! Number.isInteger( n ) || n < 1 || n > 99 ) return null;
		return n;
	}

	/**
	 * @param {string} key
	 * @returns {number | null}
	 */
	_loadPosition( key ) {
		try {
			return this._normalizePosition( this._storage?.getItem( key ) );
		} catch {
			return null;
		}
	}

	/**
	 * @param {string} key
	 * @param {number} [fallback]
	 */
	_loadVolume( key, fallback = DEFAULT_VOLUME ) {
		try {
			return normalizeVolume( this._storage?.getItem( key ), fallback );
		} catch {
			return fallback;
		}
	}

	/**
	 * @param {string} key
	 * @param {boolean} fallback
	 */
	_loadBool( key, fallback ) {
		try {
			return parseBool( this._storage?.getItem( key ), fallback );
		} catch {
			return fallback;
		}
	}

	/**
	 * @param {'ghostEnabled' | 'splitToastsEnabled' | 'splitToastsDocked' | 'practiceResetFxEnabled' | 'practiceResetCountdownEnabled' | 'audioMuted' | 'perfDetailsEnabled' | 'reduceResolution' | 'tireMarksEnabled' | 'smokeVfxEnabled'} field
	 * @param {boolean} next
	 * @param {string} key
	 */
	_setBool( field, next, key ) {
		if ( field === 'ghostEnabled' ) {
			if ( this._ghostEnabled === next ) return next;
			this._ghostEnabled = next;
		} else if ( field === 'splitToastsEnabled' ) {
			if ( this._splitToastsEnabled === next ) return next;
			this._splitToastsEnabled = next;
		} else if ( field === 'splitToastsDocked' ) {
			if ( this._splitToastsDocked === next ) return next;
			this._splitToastsDocked = next;
		} else if ( field === 'audioMuted' ) {
			if ( this._audioMuted === next ) return next;
			this._audioMuted = next;
		} else if ( field === 'perfDetailsEnabled' ) {
			if ( this._perfDetailsEnabled === next ) return next;
			this._perfDetailsEnabled = next;
		} else if ( field === 'reduceResolution' ) {
			if ( this._reduceResolution === next ) return next;
			this._reduceResolution = next;
		} else if ( field === 'tireMarksEnabled' ) {
			if ( this._tireMarksEnabled === next ) return next;
			this._tireMarksEnabled = next;
		} else if ( field === 'smokeVfxEnabled' ) {
			if ( this._smokeVfxEnabled === next ) return next;
			this._smokeVfxEnabled = next;
		} else if ( field === 'practiceResetCountdownEnabled' ) {
			if ( this._practiceResetCountdownEnabled === next ) return next;
			this._practiceResetCountdownEnabled = next;
		} else {
			if ( this._practiceResetFxEnabled === next ) return next;
			this._practiceResetFxEnabled = next;
		}
		try {
			this._storage?.setItem( key, encodeBool( next ) );
		} catch { /* keep in memory */ }
		this._notifySettings();
		return next;
	}

	/**
	 * @param {'masterVolume' | 'sfxVolume' | 'engineVolume' | 'botAudioVolume'} field
	 * @param {unknown} value
	 * @param {string} key
	 */
	_setVolume( field, value, key ) {
		const next = normalizeVolume( value );
		if ( field === 'masterVolume' ) {
			if ( next === this._masterVolume ) return next;
			this._masterVolume = next;
		} else if ( field === 'sfxVolume' ) {
			if ( next === this._sfxVolume ) return next;
			this._sfxVolume = next;
		} else if ( field === 'engineVolume' ) {
			if ( next === this._engineVolume ) return next;
			this._engineVolume = next;
		} else {
			if ( next === this._botAudioVolume ) return next;
			this._botAudioVolume = next;
		}
		try {
			this._storage?.setItem( key, String( next ) );
		} catch { /* keep in memory */ }
		this._notifySettings();
		return next;
	}

	_notifySettings() {
		const snapshot = this.getHudSettings();
		for ( const listener of this._settingsListeners ) {
			listener( snapshot );
		}
	}

}
