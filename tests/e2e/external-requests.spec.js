import { test, expect } from '../helpers/test.js';
import { collectRequestHosts } from '../helpers/payloadWatch.js';

const VARIANT = process.env.BUILD_VARIANT || 'standalone';

test.describe( 'external requests', () => {
	test.beforeEach( ( { page: _page }, testInfo ) => {
		test.skip(
			! testInfo.config.configFile?.includes( 'production' ),
			'production config only',
		);
	} );

	test( 'standalone build uses only local host', async ( { page } ) => {
		test.skip( VARIANT !== 'standalone', 'standalone variant only' );

		const external = await collectRequestHosts( page, '/?mute=1&seed=123' );
		expect( external ).toEqual( [] );
	} );

	test( 'portal builds have empty external allowlist until SDK integration', async ( { page } ) => {
		test.skip( VARIANT === 'standalone', 'portal variants only' );

		const external = await collectRequestHosts( page, '/?mute=1&seed=123' );
		expect( external ).toEqual( [] );
	} );
} );
