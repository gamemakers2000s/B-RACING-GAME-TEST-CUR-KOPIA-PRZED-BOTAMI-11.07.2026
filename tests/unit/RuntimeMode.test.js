import { describe, expect, it } from 'vitest';
import { parseRuntimeMode, storageKey } from '../../js/app/RuntimeMode.js';

describe( 'RuntimeMode', () => {
	it( 'parses test and debug flags', () => {
		const runtime = parseRuntimeMode( new URLSearchParams( 'test=1&debug=1&mute=1&seed=123' ), /** @type {ImportMetaEnv} */ ( { DEV: false, PROD: true } ) );
		expect( runtime.test ).toBe( true );
		expect( runtime.debug ).toBe( true );
		expect( runtime.mute ).toBe( true );
		expect( runtime.seed ).toBe( 123 );
		expect( runtime.mode ).toBe( 'test' );
		expect( runtime.enableAudio ).toBe( false );
	} );

	it( 'uses separate storage namespace in test mode', () => {
		const runtime = parseRuntimeMode( new URLSearchParams( 'test=1' ), /** @type {ImportMetaEnv} */ ( { DEV: false, PROD: true } ) );
		expect( storageKey( runtime, 'bestLap.' ) ).toBe( 'racing.test.bestLap.' );
	} );

	it( 'enables debug API in dev without flags', () => {
		const runtime = parseRuntimeMode( new URLSearchParams( '' ), /** @type {ImportMetaEnv} */ ( { DEV: true, PROD: false } ) );
		expect( runtime.enableDebugApi ).toBe( true );
	} );

	it( 'disables debug API in production without flags', () => {
		const runtime = parseRuntimeMode( new URLSearchParams( '' ), /** @type {ImportMetaEnv} */ ( { DEV: false, PROD: true } ) );
		expect( runtime.enableDebugApi ).toBe( false );
	} );
} );
