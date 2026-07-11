export const DEFAULT_SEED = 123;

export const DEFAULT_GAME_QUERY = {
	test: '1',
	debug: '1',
	mute: '1',
	seed: String( DEFAULT_SEED ),
};

/**
 * Console / network messages matching these patterns are recorded but not fatal.
 * Each entry must be a RegExp with a short comment in the array below.
 */
export const WARNING_ALLOWLIST = [
	/favicon\.ico/i, // missing favicon
	/DevTools failed to load source map/i,
	/AudioContext was not allowed to start/i, // autoplay policy before gesture
	/^GET \S+\/js\/EngineWorklet\.js net::ERR_ABORTED$/i, // mute=1 / popup navigation aborts worklet fetch
];

export const SCREENSHOT_DIR = 'test-results/screenshots';
