import { DEFAULT_SPEED_UNIT, SPEED_UNITS, normalizeSpeedUnit } from '../ui/SpeedUnits.js';

const DEFAULT_SPEED_UNIT_KEY = 'racing.settings.speedUnit';
const DEFAULT_GHOST_KEY = 'racing.settings.ghostEnabled';
const DEFAULT_SPLIT_TOASTS_KEY = 'racing.settings.splitToastsEnabled';
const DEFAULT_SPLIT_DOCK_KEY = 'racing.settings.splitToastsDocked';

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

export class PlayerPreferences {

	/**
	 * @param {{
	 *   storage?: { getItem(key: string): string | null, setItem(key: string, value: string): void } | null,
	 *   speedUnitKey?: string,
	 *   ghostEnabledKey?: string,
	 *   splitToastsEnabledKey?: string,
	 *   splitToastsDockedKey?: string,
	 * }} [options]
	 */
	constructor( options = {} ) {
		this._storage = options.storage ?? null;
		this._speedUnitKey = options.speedUnitKey ?? DEFAULT_SPEED_UNIT_KEY;
		this._ghostEnabledKey = options.ghostEnabledKey ?? DEFAULT_GHOST_KEY;
		this._splitToastsEnabledKey = options.splitToastsEnabledKey ?? DEFAULT_SPLIT_TOASTS_KEY;
		this._splitToastsDockedKey = options.splitToastsDockedKey ?? DEFAULT_SPLIT_DOCK_KEY;
		/** @type {Set<(unit: 'kmh' | 'mph') => void>} */
		this._listeners = new Set();
		/** @type {Set<(settings: ReturnType<PlayerPreferences['getHudSettings']>) => void>} */
		this._settingsListeners = new Set();
		this._speedUnit = this._loadSpeedUnit();
		this._ghostEnabled = this._loadBool( this._ghostEnabledKey, true );
		this._splitToastsEnabled = this._loadBool( this._splitToastsEnabledKey, true );
		this._splitToastsDocked = this._loadBool( this._splitToastsDockedKey, false );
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

	getHudSettings() {
		return {
			ghostEnabled: this._ghostEnabled,
			splitToastsEnabled: this._splitToastsEnabled,
			splitToastsDocked: this._splitToastsDocked,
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
	 * @param {'ghostEnabled' | 'splitToastsEnabled' | 'splitToastsDocked'} field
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
		} else {
			if ( this._splitToastsDocked === next ) return next;
			this._splitToastsDocked = next;
		}
		try {
			this._storage?.setItem( key, encodeBool( next ) );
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
