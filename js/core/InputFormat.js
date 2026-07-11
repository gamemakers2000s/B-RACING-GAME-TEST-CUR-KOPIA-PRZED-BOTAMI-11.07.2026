/**
 * @typedef {Object} NormalizedInput
 * @property {number} steer
 * @property {number} throttle
 * @property {number} brake
 * @property {number} reverse
 * @property {boolean} restartPressed
 * @property {boolean} pausePressed
 * @property {string} source
 */

/**
 * @returns {NormalizedInput}
 */
export function createEmptyInput( source = 'none' ) {
	return {
		steer: 0,
		throttle: 0,
		brake: 0,
		reverse: 0,
		restartPressed: false,
		pausePressed: false,
		source,
	};
}

/**
 * Convert normalized input to legacy `{ x, z, touchActive }` for Vehicle.
 * @param {NormalizedInput} input
 */
export function normalizedToLegacy( input ) {
	let z = 0;
	if ( input.throttle > 0 ) z += input.throttle;
	if ( input.reverse > 0 ) z -= input.reverse;
	if ( input.brake > 0 && z > 0 ) z *= Math.max( 0, 1 - input.brake );
	const x = input.steer;
	return { x, z, touchActive: false };
}

/**
 * @param {{ x: number, z: number, touchActive?: boolean }} legacy
 * @param {string} source
 * @returns {NormalizedInput}
 */
export function legacyToNormalized( legacy, source ) {
	return {
		steer: legacy.x,
		throttle: Math.max( 0, legacy.z ),
		brake: 0,
		reverse: Math.max( 0, - legacy.z ),
		restartPressed: false,
		pausePressed: false,
		source,
	};
}

/**
 * Clamp normalized channels to sane ranges.
 * @param {NormalizedInput} input
 * @returns {NormalizedInput}
 */
export function clampNormalizedInput( input ) {
	const clamp01 = ( v ) => Math.max( 0, Math.min( 1, v ) );
	const clamp11 = ( v ) => Math.max( - 1, Math.min( 1, v ) );
	return {
		steer: clamp11( input.steer ),
		throttle: clamp01( input.throttle ),
		brake: clamp01( input.brake ),
		reverse: clamp01( input.reverse ),
		restartPressed: Boolean( input.restartPressed ),
		pausePressed: Boolean( input.pausePressed ),
		source: input.source || 'test',
	};
}
