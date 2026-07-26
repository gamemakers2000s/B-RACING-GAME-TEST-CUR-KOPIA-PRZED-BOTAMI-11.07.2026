import { test, expect } from '../helpers/test.js';

test.describe( 'production build', () => {
	test.beforeEach( ( { page: _page }, testInfo ) => {
		test.skip(
			! testInfo.config.configFile?.includes( 'production' ),
			'production config only',
		);
	} );

	test( 'hides debug API without test/debug flags', async ( { page } ) => {
		await page.goto( '/?seed=123', { waitUntil: 'domcontentloaded', timeout: 120_000 } );
		await page.waitForFunction( () => window.__GAME_READY__ === true, { timeout: 120_000 } );

		const hasDebug = await page.evaluate( () => window.__GAME_DEBUG__ !== undefined );
		expect( hasDebug ).toBe( false );
	} );

	test( 'exposes debug API with explicit test flags', async ( { page } ) => {
		await page.goto( '/?test=1&debug=1&mute=1&seed=123', {
			waitUntil: 'domcontentloaded',
			timeout: 120_000,
		} );
		await page.waitForFunction( () => window.__GAME_DEBUG__ != null, { timeout: 30_000 } );
		const version = await page.evaluate( () => window.__GAME_DEBUG__.version );
		expect( version ).toBe( 9 );
	} );

	test( 'uses relative asset paths without external requests', async ( { page } ) => {
		/** @type {string[]} */
		const external = [];

		page.on( 'request', ( request ) => {
			const url = request.url();
			if ( url.startsWith( 'http://127.0.0.1:4173' ) ) return;
			if ( url.startsWith( 'data:' ) || url.startsWith( 'blob:' ) ) return;
			external.push( url );
		} );

		await page.goto( '/?test=1&debug=1&mute=1&seed=123', {
			waitUntil: 'domcontentloaded',
			timeout: 120_000,
		} );
		await page.waitForFunction( () => window.__GAME_READY__ === true, { timeout: 120_000 } );
		await page.evaluate( () => window.__GAME_DEBUG__.step( 5 ) );

		const scriptSrc = await page.evaluate( () => {
			const el = document.querySelector( 'script[type="module"]' );
			return el?.getAttribute( 'src' ) ?? '';
		} );
		expect( scriptSrc.startsWith( 'http' ) ).toBe( false );

		expect( external ).toEqual( [] );
	} );

	test( 'loads AudioWorklet module from relative path', async ( { page } ) => {
		await page.goto( '/?mute=1&seed=123', { waitUntil: 'domcontentloaded', timeout: 120_000 } );
		await page.waitForFunction( () => window.__GAME_READY__ === true, { timeout: 120_000 } );

		const workletOk = await page.evaluate( async () => {
			try {
				const ctx = new AudioContext();
				await ctx.audioWorklet.addModule( 'js/EngineWorklet.js' );
				await ctx.close();
				return true;
			} catch {
				return false;
			}
		} );
		expect( workletOk ).toBe( true );
	} );

	test( 'editor.html loads in production', async ( { page } ) => {
		await page.goto( '/editor.html', { waitUntil: 'domcontentloaded', timeout: 120_000 } );
		await expect( page.locator( '#toolbar' ) ).toBeVisible();
		await expect( page.locator( 'canvas' ).first() ).toBeVisible();
	} );
} );
