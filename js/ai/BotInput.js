import { BOT_INPUT_IDLE, SAFE_BOT_INPUT } from './config/BotConstants.js';

/**
 * @typedef {{
 *   throttle: number,
 *   brake: number,
 *   steer: number,
 *   handbrake: boolean,
 *   resetRequest: boolean,
 * }} BotInput
 */

function finiteOr( value, fallback ) {
	const n = Number( value );
	return Number.isFinite( n ) ? n : fallback;
}

function clamp( value, min, max ) {
	return Math.max( min, Math.min( max, value ) );
}

/**
 * @param {Partial<BotInput> | null | undefined} input
 * @param {{ safeFallback?: boolean }} [options]
 */
export function sanitizeBotInput( input, options = {} ) {
	const fallback = options.safeFallback ? SAFE_BOT_INPUT : BOT_INPUT_IDLE;
	if ( ! input || typeof input !== 'object' ) return { ...fallback };

	const throttle = clamp( finiteOr( input.throttle, fallback.throttle ), 0, 1 );
	const brake = clamp( finiteOr( input.brake, fallback.brake ), 0, 1 );
	const steer = clamp( finiteOr( input.steer, fallback.steer ), - 1, 1 );

	if ( ! Number.isFinite( throttle + brake + steer ) ) return { ...SAFE_BOT_INPUT };
	return {
		throttle,
		brake,
		steer,
		handbrake: Boolean( input.handbrake ),
		resetRequest: Boolean( input.resetRequest ),
	};
}

export function createIdleBotInput() {
	return { ...BOT_INPUT_IDLE };
}
