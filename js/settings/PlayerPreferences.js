import { DEFAULT_SPEED_UNIT, SPEED_UNITS, normalizeSpeedUnit } from '../ui/SpeedUnits.js';

const DEFAULT_SPEED_UNIT_KEY = 'racing.settings.speedUnit';

export class PlayerPreferences {

	/**
	 * @param {{
	 *   storage?: { getItem(key: string): string | null, setItem(key: string, value: string): void } | null,
	 *   speedUnitKey?: string,
	 * }} [options]
	 */
	constructor( options = {} ) {
		this._storage = options.storage ?? null;
		this._speedUnitKey = options.speedUnitKey ?? DEFAULT_SPEED_UNIT_KEY;
		/** @type {Set<(unit: 'kmh' | 'mph') => void>} */
		this._listeners = new Set();
		this._speedUnit = this._loadSpeedUnit();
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

	/** @param {(unit: 'kmh' | 'mph') => void} listener */
	subscribe( listener ) {
		if ( typeof listener !== 'function' ) return () => {};
		this._listeners.add( listener );
		return () => this._listeners.delete( listener );
	}

	destroy() {
		this._listeners.clear();
		this._storage = null;
	}

	_loadSpeedUnit() {
		try {
			return normalizeSpeedUnit( this._storage?.getItem( this._speedUnitKey ) );
		} catch {
			return DEFAULT_SPEED_UNIT;
		}
	}

}
