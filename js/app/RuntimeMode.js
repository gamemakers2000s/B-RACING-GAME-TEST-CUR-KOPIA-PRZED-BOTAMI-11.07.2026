/**
 * Parse runtime configuration from URL search params and Vite env.
 * @param {URLSearchParams} search
 * @param {ImportMetaEnv} env
 */
export function parseRuntimeMode( search, env = import.meta.env ) {
	const test = search.get( 'test' ) === '1';
	const debug = search.get( 'debug' ) === '1';
	const mute = search.get( 'mute' ) === '1' || test;
	const seedRaw = search.get( 'seed' );
	const seed = seedRaw !== null && seedRaw !== '' ? Number( seedRaw ) : 12345;
	const quality = search.get( 'quality' ) || 'default';
	const map = search.get( 'map' );
	const track = search.get( 'track' );
	const touchUi = search.get( 'touch' ) === '1' || ! test;

	const isDev = Boolean( env?.DEV );
	const isProd = Boolean( env?.PROD );
	const enableDebugApi = isDev || test || debug;
	const enableAudio = ! mute && ! test;
	const fixedStep = 1 / 60;
	const storageNamespace = test ? 'racing.test.' : 'racing.';

	/** Stable id for best-lap / ghost / splits storage. */
	const trackId = track || map || 'default';

	return {
		test,
		debug,
		mute,
		seed: Number.isFinite( seed ) ? ( seed | 0 ) : 12345,
		quality,
		map,
		track,
		trackId,
		touchUi,
		isDev,
		isProd,
		enableDebugApi,
		enableAudio,
		fixedStep,
		storageNamespace,
		mode: test ? 'test' : ( debug ? 'debug' : 'normal' ),
	};
}

export function applyRuntimeDocumentFlags( runtime, doc = document ) {
	if ( runtime.test ) {
		doc.documentElement.setAttribute( 'data-test-mode', 'true' );
	}
}

export function storageKey( runtime, suffix ) {
	return `${ runtime.storageNamespace }${ suffix }`;
}
