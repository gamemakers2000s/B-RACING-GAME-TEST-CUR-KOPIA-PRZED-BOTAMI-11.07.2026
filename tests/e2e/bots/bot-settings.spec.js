import { test, expect } from '../../helpers/test.js';
import { GamePage } from '../../helpers/GamePage.js';
import { BotGamePage } from '../../helpers/BotGamePage.js';

test.describe( 'bot settings', () => {
	test( 'lobby settings persist count and difficulty and apply on race start', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );

		await page.getByTestId( 'lobby-opponents-3' ).click();
		await page.getByTestId( 'lobby-difficulty-hard' ).click();
		expect( await page.evaluate( () => localStorage.getItem( 'racing.test.settings.botOpponents' ) ) ).toBe( '3' );
		expect( await page.evaluate( () => localStorage.getItem( 'racing.test.settings.botDifficulty' ) ) ).toBe( 'hard' );
		// Solo has no opponents by design; the configured bots join once the race starts.
		expect( await page.evaluate( () => window.__GAME_DEBUG__.getBots().length ) ).toBe( 0 );

		await page.getByTestId( 'lobby-start-race' ).click();
		await expect( page.getByTestId( 'lobby' ) ).toBeHidden();
		expect( await page.evaluate( () => window.__GAME_DEBUG__.getBots().length ) ).toBe( 3 );
		expect( await page.evaluate( () => window.__GAME_DEBUG__.getBots()[ 0 ].difficulty ) ).toBe( 'hard' );

		// Mode, count and difficulty survive a reload.
		await page.reload( { waitUntil: 'domcontentloaded' } );
		await game.waitUntilReady();
		expect( await page.evaluate( () => window.__GAME_DEBUG__.getBots().length ) ).toBe( 3 );
		expect( await page.evaluate( () => window.__GAME_DEBUG__.getBots()[ 0 ].difficulty ) ).toBe( 'hard' );
	} );

	test( 'explicit test URL remains authoritative and locks lobby controls', async ( { page } ) => {
		const game = new BotGamePage( page );
		await game.openBots( { opponents: 1, difficulty: 'expert', botSeed: 77 } );
		await page.evaluate( () => window.__GAME_DEBUG__.openLobby() );

		await expect( page.getByTestId( 'lobby-opponents-1' ) ).toHaveAttribute( 'aria-checked', 'true' );
		await expect( page.getByTestId( 'lobby-opponents-1' ) ).toBeDisabled();
		await expect( page.getByTestId( 'lobby-opponents-3' ) ).toBeDisabled();
		await expect( page.getByTestId( 'lobby-difficulty-expert' ) ).toHaveAttribute( 'aria-checked', 'true' );
		await expect( page.getByTestId( 'lobby-difficulty-expert' ) ).toBeDisabled();
		await expect( page.getByTestId( 'lobby-difficulty-hard' ) ).toBeDisabled();
	} );
} );
