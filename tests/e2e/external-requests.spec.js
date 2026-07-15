import { test, expect } from '../helpers/test.js';
import { collectRequestHosts } from '../helpers/payloadWatch.js';

test.describe( 'external requests', () => {
	test.beforeEach( ( { page: _page }, testInfo ) => {
		test.skip(
			! testInfo.config.configFile?.includes( 'production' ),
			'production config only',
		);
	} );

	test( 'standalone build uses only local host', async ( { page } ) => {
		const external = await collectRequestHosts( page, '/?mute=1&seed=123' );
		expect( external ).toEqual( [] );
	} );
} );
