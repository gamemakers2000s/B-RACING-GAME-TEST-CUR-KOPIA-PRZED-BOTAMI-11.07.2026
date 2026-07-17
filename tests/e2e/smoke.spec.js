import { test, expect } from '../helpers/test.js';
import { GamePage } from '../helpers/GamePage.js';

test.describe( 'smoke', () => {
	test( 'loads game, canvas, assets, and first frame', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();

		const canvas = page.locator( 'canvas' ).first();
		await expect( canvas ).toBeVisible();

		const box = await canvas.boundingBox();
		expect( box ).not.toBeNull();
		expect( box.width ).toBeGreaterThan( 0 );
		expect( box.height ).toBeGreaterThan( 0 );

		const assets = await page.evaluate( () => window.__GAME_DEBUG__.getAssetStatus() );
		expect( assets.loaded ).toBe( assets.expected );
		expect( assets.models.length ).toBeGreaterThan( 0 );

		const before = await game.getState();
		expect( Number.isFinite( before.vehicle.position[ 0 ] ) ).toBe( true );
		expect( Number.isFinite( before.vehicle.position[ 1 ] ) ).toBe( true );
		expect( Number.isFinite( before.vehicle.position[ 2 ] ) ).toBe( true );

		await game.step( 1 );

		const after = await game.getState();
		expect( after.frame ).toBe( before.frame + 1 );

		const renderInfo = await page.evaluate( () => window.__GAME_DEBUG__.getRendererInfo() );
		expect( renderInfo.render.calls ).toBeGreaterThan( 0 );

		await game.screenshot( 'start' );
	} );

	test( 'loads named track from maps library', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open( { query: { track: 'default' } } );

		const assets = await page.evaluate( () => window.__GAME_DEBUG__.getAssetStatus() );
		expect( assets.loaded ).toBe( assets.expected );
		expect( assets.trackCellCount ).toBeGreaterThan( 1 );

		await game.step( 5 );
		const state = await game.getState();
		expect( Number.isFinite( state.vehicle.position[ 0 ] ) ).toBe( true );
	} );

	test( 'settings menu opens and toggles ghost pref', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();

		await expect( page.getByTestId( 'settings-open' ) ).toBeVisible();
		await page.getByTestId( 'settings-open' ).click();
		await expect( page.getByTestId( 'settings-menu' ) ).toHaveClass( /is-open/ );

		const ghost = page.getByTestId( 'settings-ghost' );
		await expect( ghost ).toBeChecked();
		await ghost.click();
		await expect( ghost ).not.toBeChecked();

		const stored = await page.evaluate( () => localStorage.getItem( 'racing.test.settings.ghostEnabled' ) );
		expect( stored ).toBe( '0' );
	} );
} );
