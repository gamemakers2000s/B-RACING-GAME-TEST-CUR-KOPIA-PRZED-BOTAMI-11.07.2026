import { describe, expect, it } from 'vitest';
import { createPlatform } from '../../js/platform/createPlatform.js';
import { StandalonePlatform } from '../../js/platform/StandalonePlatform.js';
import { MockPlatform } from '../../js/platform/MockPlatform.js';

describe( 'createPlatform', () => {
	it( 'returns StandalonePlatform for standalone mode', () => {
		const platform = createPlatform( /** @type {ImportMetaEnv} */ ( /** @type {unknown} */ ( { MODE: 'standalone' } ) ) );
		expect( platform ).toBeInstanceOf( StandalonePlatform );
	} );

	it( 'returns MockPlatform when VITE_MOCK_PLATFORM is set', () => {
		const platform = createPlatform( /** @type {ImportMetaEnv} */ ( /** @type {unknown} */ ( { MODE: 'standalone', VITE_MOCK_PLATFORM: 'true' } ) ) );
		expect( platform ).toBeInstanceOf( MockPlatform );
	} );

	it( 'uses standalone adapter for portal modes until SDK integration', () => {
		const poki = createPlatform( /** @type {ImportMetaEnv} */ ( /** @type {unknown} */ ( { MODE: 'poki' } ) ) );
		expect( poki ).toBeInstanceOf( StandalonePlatform );
		expect( /** @type {StandalonePlatform} */ ( poki ).variant ).toBe( 'poki' );
	} );
} );
