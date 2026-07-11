import { test as base, expect } from '@playwright/test';
import { ErrorWatch } from './ErrorWatch.js';

export const test = base.extend( {
	errorWatch: [
		async ( { page, context }, use ) => {

			const watch = new ErrorWatch();
			const pages = new Set();

			const attach = ( target ) => {
				pages.add( target );
				watch.attach( target );
			};

			attach( page );
			context.on( 'page', attach );

			await use( watch );

			for ( const target of pages ) {
				if ( target.isClosed() ) continue;

				await watch.collectBootError( target );

				const gameErrors = await target.evaluate( () =>
					window.__GAME_DEBUG__?.getErrors?.() ?? [],
				).catch( () => [] );

				expect( gameErrors ).toEqual( [] );
			}

			expect(
				watch.hasUnexpectedErrors(),
				watch.formatReport(),
			).toBe( false );
		},
		/** @type {any} */ ( { auto: true } ),
	],
} );

export { expect } from '@playwright/test';
