export const SPEED_UNITS = Object.freeze( {
	KMH: 'kmh',
	MPH: 'mph',
} );

export const DEFAULT_SPEED_UNIT = SPEED_UNITS.KMH;

const METERS_PER_SECOND_TO_KMH = 3.6;
const METERS_PER_SECOND_TO_MPH = 2.2369362921;
const SPEED_DEADZONE_MPS = 0.15;
const MAX_DISPLAY_SPEED = 999;

/**
 * @param {unknown} value
 * @returns {value is 'kmh' | 'mph'}
 */
export function isSpeedUnit( value ) {
	return value === SPEED_UNITS.KMH || value === SPEED_UNITS.MPH;
}

/**
 * @param {unknown} value
 * @returns {'kmh' | 'mph'}
 */
export function normalizeSpeedUnit( value ) {
	return isSpeedUnit( value ) ? value : DEFAULT_SPEED_UNIT;
}

/**
 * @param {{ x?: number, y?: number, z?: number } | null | undefined} vector
 */
export function horizontalSpeed( vector ) {
	const x = vector?.x;
	const z = vector?.z;
	if ( ! Number.isFinite( x ) || ! Number.isFinite( z ) ) return 0;
	return Math.hypot( x, z );
}

/**
 * @param {number} metersPerSecond
 * @param {unknown} unit
 */
export function convertSpeed( metersPerSecond, unit ) {
	const safeSpeed = Number.isFinite( metersPerSecond ) ? Math.max( 0, metersPerSecond ) : 0;
	const multiplier = normalizeSpeedUnit( unit ) === SPEED_UNITS.MPH
		? METERS_PER_SECOND_TO_MPH
		: METERS_PER_SECOND_TO_KMH;
	return safeSpeed * multiplier;
}

/**
 * @param {number} metersPerSecond
 * @param {unknown} unit
 */
export function formatSpeedValue( metersPerSecond, unit ) {
	const safeSpeed = Number.isFinite( metersPerSecond ) && metersPerSecond >= SPEED_DEADZONE_MPS
		? metersPerSecond
		: 0;
	const roundedSpeed = Math.round( convertSpeed( safeSpeed, unit ) );
	return Math.min( MAX_DISPLAY_SPEED, Math.max( 0, roundedSpeed ) );
}

/**
 * @param {unknown} unit
 */
export function getSpeedUnitLabel( unit ) {
	return normalizeSpeedUnit( unit ) === SPEED_UNITS.MPH ? 'mph' : 'km/h';
}
