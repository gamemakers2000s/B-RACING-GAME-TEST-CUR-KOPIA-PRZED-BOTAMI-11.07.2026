import { test, expect } from '../helpers/test.js';
import { GamePage } from '../helpers/GamePage.js';
import { decodeCells } from '../../js/Track.js';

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

	test( 'editor play opens custom map in game', async ( { page, context } ) => {
		await page.goto( '/editor.html', { waitUntil: 'domcontentloaded', timeout: 120_000 } );

		const canvas = page.locator( 'canvas' ).first();
		await expect( canvas ).toBeVisible();

		const toolbar = page.locator( '#toolbar' );
		await expect( toolbar ).toBeVisible();

		await page.click( '#btn-road' );

		const box = await canvas.boundingBox();
		expect( box ).not.toBeNull();

		const drawY = box.y + box.height * 0.45;
		const drawStartX = box.x + box.width * 0.25;
		const drawEndX = box.x + box.width * 0.8;

		await page.mouse.move( drawStartX, drawY );
		await page.mouse.down();
		await page.mouse.move( drawEndX, drawY, { steps: 24 } );
		await page.mouse.up();

		await expect.poll(
			async () => page.evaluate( () => window.__editorGetCellCount?.() ?? 0 ),
			{ timeout: 30_000 },
		).toBeGreaterThan( 1 );

		const mapCode = await page.evaluate( () => window.__editorEncodeMap?.() ?? '' );
		expect( mapCode ).toBeTruthy();
		expect( decodeCells( mapCode ).length ).toBeGreaterThan( 1 );

		const popupPromise = context.waitForEvent( 'page' );
		await page.click( '#btn-play' );
		const gamePopup = await popupPromise;
		expect( gamePopup.url() ).toContain( 'track=__draft__' );
		await gamePopup.close();

		const gamePage = await context.newPage();
		const game = new GamePage( gamePage );
		await game.open( { map: mapCode } );

		const assets = await gamePage.evaluate( () => window.__GAME_DEBUG__.getAssetStatus() );
		expect( assets.loaded ).toBe( assets.expected );
		expect( assets.customMapLoaded ).toBe( true );
		expect( assets.trackCellCount ).toBeGreaterThan( 1 );

		await game.step( 30 );
		const state = await game.getState();
		expect( Number.isFinite( state.vehicle.position[ 0 ] ) ).toBe( true );

		await game.screenshot( 'editor' );
	} );
} );
