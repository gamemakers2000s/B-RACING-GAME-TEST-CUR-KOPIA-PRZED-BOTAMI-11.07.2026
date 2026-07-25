import { expect, test } from '@playwright/test';

async function waitForGame( page ) {
	await page.waitForFunction( () => window.__GAME_READY__ === true && window.__GAME_DEBUG__ != null, { timeout: 60_000 } );
}

async function launchCurrentRound( page ) {
	await page.getByRole( 'button', { name: /round \d+ preview/i } ).click();
	await expect( page.getByTestId( 'campaign-screen' ) ).toContainText( 'Starting grid' );
	await Promise.all( [
		page.waitForURL( /campaignSlot=1.*campaignId=.*campaignRound=\d/, { timeout: 60_000 } ),
		page.getByRole( 'button', { name: 'Start round' } ).click(),
	] );
	await waitForGame( page );
}

test.describe( 'Campaign / season MVP', () => {
	test( 'runs four deterministic rounds, locks input after player finish, and archives once', async ( { page } ) => {
		await page.goto( '/?test=1&debug=1&mute=1&track=default', { waitUntil: 'domcontentloaded', timeout: 120_000 } );
		await waitForGame( page );
		await page.evaluate( () => window.__GAME_DEBUG__.openCampaignHub() );
		await expect( page.getByTestId( 'campaign-screen' ) ).toBeVisible();
		await expect( page.getByTestId( 'campaign-slot-1' ) ).toContainText( 'Empty slot' );
		await page.getByTestId( 'campaign-slot-1' ).getByRole( 'button', { name: 'New campaign' } ).click();
		await page.locator( '[data-campaign-difficulty]' ).selectOption( 'campaign-default' );
		await page.getByRole( 'button', { name: 'Create season' } ).click();
		await expect( page.getByTestId( 'campaign-screen' ) ).toContainText( 'Round 1 preview' );

		for ( let round = 0; round < 4; round ++ ) {
			await launchCurrentRound( page );
			const runtime = await page.evaluate( () => ( {
				campaign: window.__GAME_DEBUG__.getCampaignState(),
				bots: window.__GAME_DEBUG__.getBots(),
				race: window.__GAME_DEBUG__.getRaceState(),
			} ) );
			expect( runtime.campaign.context.roundIndex ).toBe( round );
			expect( runtime.bots ).toHaveLength( 5 );
			expect( runtime.race.mode ).toBe( 'race' );
			expect( runtime.race.opponents ).toBe( 5 );
			expect( runtime.bots.map( ( bot ) => bot.id ) ).toEqual( [ 1001, 1002, 1003, 1004, 1005 ] );

			const playerFinish = await page.evaluate( () => window.__GAME_DEBUG__.completeRaceLapForTest() );
			expect( playerFinish ).toEqual( { finished: true, status: 'player-finished' } );
			const waiting = await page.evaluate( () => window.__GAME_DEBUG__.getCampaignState() );
			expect( waiting.playerInputLocked ).toBe( true );
			expect( waiting.finishWindowRemaining ).toBe( 10 );
			expect( waiting.resultCommitted ).toBe( false );

			const finalized = await page.evaluate( () => window.__GAME_DEBUG__.finalizeCampaignRaceForTest() );
			expect( finalized ).toEqual( { finished: true, committed: true } );
			const resultTestId = round === 3 ? 'campaign-final-results' : 'campaign-round-results';
			await expect( page.getByTestId( resultTestId ) ).toBeVisible();
			await expect( page.getByTestId( resultTestId ).locator( 'li' ) ).toHaveCount( 6 );
			await page.getByTestId( resultTestId ).getByRole( 'button', {
				name: round === 3 ? 'Open archive' : 'Season overview',
			} ).click();
			await expect( page.getByTestId( 'campaign-screen' ) ).toBeVisible();
		}

		await expect( page.getByTestId( 'campaign-screen' ) ).toContainText( 'Season archive' );
		const finalState = await page.evaluate( () => window.__GAME_DEBUG__.getCampaignState() );
		expect( finalState.slots[ 0 ].status ).toBe( 'empty' );
		expect( finalState.archive ).toHaveLength( 1 );
	} );

	test( 'rejects an incomplete campaign deep link to the campaign hub', async ( { page } ) => {
		await page.setViewportSize( { width: 390, height: 844 } );
		await page.goto( '/?test=1&debug=1&mute=1&campaignSlot=1', { waitUntil: 'domcontentloaded', timeout: 120_000 } );
		await waitForGame( page );
		await expect( page.getByTestId( 'campaign-screen' ) ).toBeVisible();
		await expect( page.getByRole( 'alert' ) ).toContainText( 'invalid' );
		const state = await page.evaluate( () => window.__GAME_DEBUG__.getCampaignState() );
		expect( state.context ).toBeNull();
		expect( state.resultCommitted ).toBe( false );
		expect( await page.evaluate( () => document.documentElement.scrollWidth <= window.innerWidth + 1 ) ).toBe( true );
	} );
} );