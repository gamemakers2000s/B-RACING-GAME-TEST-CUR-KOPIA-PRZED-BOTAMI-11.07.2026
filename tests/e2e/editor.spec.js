import { test, expect } from '../helpers/test.js';

test.describe( 'track editor', () => {
	test( 'editor loads default map with multiple cells', async ( { page } ) => {
		await page.goto( '/editor.html?track=default', { waitUntil: 'domcontentloaded', timeout: 120_000 } );
		await expect( page.locator( 'canvas' ).first() ).toBeVisible();
		await expect.poll(
			async () => page.evaluate( () => window.__editorGetCellCount?.() ?? 0 ),
			{ timeout: 30_000 },
		).toBeGreaterThan( 1 );
		const cps = await page.evaluate( () => window.__editorGetCheckpoints?.() ?? [] );
		expect( cps.length ).toBeGreaterThan( 0 );
	} );

	test( 'editor validates both layouts and Play opens a point-to-point draft', async ( { page, context } ) => {
		await page.goto( '/editor.html?test=1&mute=1&track=sprint-straight', {
			waitUntil: 'domcontentloaded',
			timeout: 120_000,
		} );
		await expect( page.locator( 'canvas' ).first() ).toBeVisible();
		await expect( page.getByTestId( 'track-validation-panel' ) ).toContainText( 'Point-to-point ready' );
		expect( await page.evaluate( () => window.__editorGetLayout?.() ) ).toBe( 'point-to-point' );
		await expect( page.locator( '#btn-start' ) ).toBeVisible();
		await expect( page.locator( '#btn-finish' ) ).toBeVisible();
		expect( await page.evaluate( () => window.__editorGetEndpointMarkers?.() ) )
			.toEqual( [ 'start', 'finish' ] );
		expect( await page.evaluate( () => window.__editorGetFinishVisualType?.() ) )
			.toBe( 'track-straight' );

		expect( await page.evaluate( () => window.__editorSetEndpoint?.( 'start', 0, 7 ) ) ).toBe( true );
		let validation = await page.evaluate( () => window.__editorGetValidation?.() );
		expect( validation.valid ).toBe( true );
		expect( validation.start ).toEqual( { gx: 0, gz: 7, orient: 10 } );
		expect( validation.finish ).toEqual( { gx: 0, gz: 0, orient: 10 } );

		expect( await page.evaluate( () => window.__editorSetEndpoint?.( 'finish', 0, 7 ) ) ).toBe( true );
		validation = await page.evaluate( () => window.__editorGetValidation?.() );
		expect( validation.valid ).toBe( true );
		expect( validation.start ).toEqual( { gx: 0, gz: 0, orient: 0 } );
		expect( validation.finish ).toEqual( { gx: 0, gz: 7, orient: 0 } );
		await expect( page.locator( '#btn-play' ) ).toBeEnabled();

		await page.click( '[data-layout="circuit"]' );
		await expect( page.locator( '#btn-play' ) ).toBeDisabled();
		await expect( page.getByTestId( 'track-validation-panel' ) ).toContainText( 'issue' );

		await page.click( '[data-layout="point-to-point"]' );
		await expect( page.locator( '#btn-play' ) ).toBeEnabled();
		expect( await page.evaluate( () => localStorage.getItem( 'racing-editor-track-layout' ) ) )
			.toBe( 'point-to-point' );
		const popupPromise = context.waitForEvent( 'page' );
		await page.click( '#btn-play' );
		const gamePopup = await popupPromise;
		expect( gamePopup.url() ).toContain( 'track=__draft__' );
		await gamePopup.waitForFunction( () => window.__GAME_READY__ === true, { timeout: 120_000 } );
		const navigation = await gamePopup.evaluate( () => window.__GAME_DEBUG__.getTrackNavigation() );
		expect( navigation.layout ).toBe( 'point-to-point' );
		expect( navigation.closed ).toBe( false );
		await gamePopup.close();
	} );

	test( 'invalid draft shows diagnostics instead of loading the default track', async ( { page } ) => {
		await page.addInitScript( () => {
			localStorage.setItem( 'racing.track.draft', JSON.stringify( {
				id: '__draft__',
				name: 'Broken draft',
				layout: 'point-to-point',
				cells: [ [ 0, 0, 'track-finish', 0 ] ],
				checkpoints: [],
			} ) );
		} );
		await page.goto( '/?test=1&mute=1&track=__draft__', {
			waitUntil: 'domcontentloaded',
			timeout: 120_000,
		} );
		await expect( page.getByTestId( 'track-error-screen' ) ).toBeVisible();
		await expect( page.getByTestId( 'track-error-screen' ) ).toContainText( 'INVALID_ENDPOINT_COUNT' );
		expect( await page.evaluate( () => window.__GAME_READY__ ) ).toBe( false );
	} );

	test( 'DEV save endpoint rejects invalid topology with shared diagnostics', async ( { request } ) => {
		const response = await request.post( '/__save-map', {
			data: {
				id: 'invalid-save',
				name: 'Invalid save',
				layout: 'point-to-point',
				cells: [ [ 0, 0, 'track-finish', 0 ] ],
				checkpoints: [],
			},
		} );
		if ( response.status() === 422 ) {
			const body = await response.json();
			expect( body.ok ).toBe( false );
			expect( body.diagnostics.map( ( row ) => row.code ) ).toContain( 'INVALID_ENDPOINT_COUNT' );
		} else {
			// Production preview intentionally does not install the DEV write middleware.
			expect( response.status() ).toBe( 404 );
		}
	} );
} );
