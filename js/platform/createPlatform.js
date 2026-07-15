import { StandalonePlatform } from './StandalonePlatform.js';
import { MockPlatform } from './MockPlatform.js';

const VALID_VARIANTS = new Set( [ 'standalone' ] );

/**
 * @param {ImportMetaEnv} [env]
 */
export function createPlatform( env = import.meta.env ) {
	const variant = VALID_VARIANTS.has( env?.MODE ) ? env.MODE : 'standalone';

	if ( env?.VITE_MOCK_PLATFORM === 'true' || env?.VITE_MOCK_PLATFORM === '1' ) {
		return new MockPlatform( { player: { id: 'mock', name: 'Mock' } } );
	}

	return new StandalonePlatform( { variant } );
}
