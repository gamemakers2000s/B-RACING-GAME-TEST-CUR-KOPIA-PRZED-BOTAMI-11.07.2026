import { test, expect } from '../helpers/test.js';
import { getBuildBudget, trackInitialPayload } from '../helpers/payloadWatch.js';

const VARIANT = process.env.BUILD_VARIANT || 'standalone';

test.describe( 'initial payload', () => {
	test.beforeEach( ( { page: _page }, testInfo ) => {
		test.skip(
			! testInfo.config.configFile?.includes( 'production' ),
			'production config only',
		);
	} );

	test( `boot transfer size within ${ VARIANT } budget`, async ( { page } ) => {
		const budget = getBuildBudget( VARIANT );
		const { totalBytes, transfers } = await trackInitialPayload( page );

		test.info().annotations.push( {
			type: 'payload',
			description: `${ VARIANT }: ${ ( totalBytes / 1024 / 1024 ).toFixed( 2 ) } MiB across ${ transfers.length } responses before __GAME_READY__`,
		} );

		expect( totalBytes ).toBeLessThanOrEqual( budget.failureBytes );
		if ( totalBytes > budget.warningBytes ) {
			test.info().annotations.push( {
				type: 'warning',
				description: `Initial payload ${ totalBytes } exceeds warning ${ budget.warningBytes }`,
			} );
		}
	} );
} );
