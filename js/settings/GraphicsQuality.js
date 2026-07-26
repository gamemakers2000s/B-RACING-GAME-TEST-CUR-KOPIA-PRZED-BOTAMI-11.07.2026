/** @typedef {{ id: string, label: string }} GraphicsQualityOption */

/** @type {GraphicsQualityOption[]} */
export const GRAPHICS_QUALITY = [
	{ id: 'auto', label: 'Auto' },
	{ id: 'superLow', label: 'Super Low' },
	{ id: 'low', label: 'Low' },
	{ id: 'medium', label: 'Medium' },
	{ id: 'high', label: 'High' },
];

export const DEFAULT_GRAPHICS_QUALITY = 'auto';

const GRAPHICS_QUALITY_IDS = new Set( GRAPHICS_QUALITY.map( ( v ) => v.id ) );

/**
 * @param {unknown} raw
 * @returns {'auto' | 'superLow' | 'low' | 'medium' | 'high'}
 */
export function normalizeGraphicsQuality( raw ) {
	if ( typeof raw === 'string' && GRAPHICS_QUALITY_IDS.has( raw ) ) {
		return /** @type {'auto' | 'superLow' | 'low' | 'medium' | 'high'} */ ( raw );
	}
	return DEFAULT_GRAPHICS_QUALITY;
}

/**
 * True when URL `?quality=` forces an explicit profile (wins over preferences).
 * @param {string | undefined} runtimeQuality
 */
export function hasExplicitRuntimeQuality( runtimeQuality ) {
	return runtimeQuality === 'superLow'
		|| runtimeQuality === 'low'
		|| runtimeQuality === 'medium'
		|| runtimeQuality === 'high'
		|| runtimeQuality === 'test';
}
