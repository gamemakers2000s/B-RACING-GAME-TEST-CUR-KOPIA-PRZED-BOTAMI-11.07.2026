import { test, expect } from '../helpers/test.js';
import { GamePage } from '../helpers/GamePage.js';

const STORAGE_KEY = 'racing.test.settings.speedUnit';
const FULL_THROTTLE = {
	steer: 0,
	throttle: 1,
	brake: 0,
	reverse: 0,
	restartPressed: false,
	pausePressed: false,
	source: 'test',
};

async function readSpeed( page ) {
	const text = await page.getByTestId( 'speedometer-value' ).textContent();
	return Number( text );
}

test.describe( 'speedometer', () => {
	test( 'starts at zero in km/h and accelerates from horizontal vehicle speed', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();

		await expect( page.getByTestId( 'speedometer' ) ).toBeVisible();
		await expect( page.getByTestId( 'speedometer-label' ) ).toHaveText( 'SPEED' );
		await expect( page.getByTestId( 'speedometer-value' ) ).toHaveText( '0' );
		await expect( page.getByTestId( 'speedometer-unit' ) ).toHaveText( 'km/h' );

		await game.setInput( FULL_THROTTLE );
		await game.step( 180 );
		const speed = await readSpeed( page );
		expect( Number.isFinite( speed ) ).toBe( true );
		expect( speed ).toBeGreaterThan( 0 );
		await expect( page.getByTestId( 'speedometer-unit' ) ).toHaveText( 'km/h' );
	} );

	test( 'switches units immediately with an approximately equivalent value', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await game.setInput( FULL_THROTTLE );
		await game.step( 120 );

		const kmh = await readSpeed( page );
		await page.getByTestId( 'speedometer-unit' ).click();
		await expect( page.getByTestId( 'speedometer-unit' ) ).toHaveText( 'mph' );
		const mph = await readSpeed( page );

		expect( mph ).toBeLessThan( kmh );
		expect( mph ).toBeCloseTo( kmh * 0.621371, 0 );
	} );

	test( 'persists both unit choices across reloads in the test namespace', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();

		await page.getByTestId( 'speedometer-unit' ).click();
		expect( await page.evaluate( ( key ) => localStorage.getItem( key ), STORAGE_KEY ) ).toBe( 'mph' );
		expect( await page.evaluate( () => localStorage.getItem( 'racing.settings.speedUnit' ) ) ).toBeNull();
		await page.reload( { waitUntil: 'domcontentloaded' } );
		await game.waitUntilReady();
		await expect( page.getByTestId( 'speedometer-unit' ) ).toHaveText( 'mph' );

		await page.getByTestId( 'speedometer-unit' ).click();
		expect( await page.evaluate( ( key ) => localStorage.getItem( key ), STORAGE_KEY ) ).toBe( 'kmh' );
		await page.reload( { waitUntil: 'domcontentloaded' } );
		await game.waitUntilReady();
		await expect( page.getByTestId( 'speedometer-unit' ) ).toHaveText( 'km/h' );
	} );

	test( 'falls back safely from a corrupted stored unit', async ( { page } ) => {
		await page.addInitScript( ( key ) => localStorage.setItem( key, 'invalid-value' ), STORAGE_KEY );
		const game = new GamePage( page );
		await game.open();
		await expect( page.getByTestId( 'speedometer-unit' ) ).toHaveText( 'km/h' );
		await expect( page.getByTestId( 'speedometer-value' ) ).toHaveText( '0' );
	} );

	test( 'restart resets the value without resetting mph', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await page.getByTestId( 'speedometer-unit' ).click();
		await game.setInput( FULL_THROTTLE );
		await game.step( 120 );
		expect( await readSpeed( page ) ).toBeGreaterThan( 0 );

		await game.restart();
		await expect( page.getByTestId( 'speedometer-value' ) ).toHaveText( '0' );
		await expect( page.getByTestId( 'speedometer-unit' ) ).toHaveText( 'mph' );
	} );

	test( 'reboot cleans up the old component and keeps one speedometer', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await game.rebootGame();
		await game.rebootGame();
		await expect( page.locator( '#speedometer' ) ).toHaveCount( 1 );
	} );

	test( 'supports keyboard activation, focus visibility, and required desktop/mobile layouts', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		const unit = page.getByTestId( 'speedometer-unit' );
		await game.setInput( FULL_THROTTLE );
		await game.step( 90 );
		await game.clearInput();
		await game.prepareScreenshot();
		await page.screenshot();

		const desktopPanel = await page.getByTestId( 'speedometer' ).boundingBox();
		expect( desktopPanel.width ).toBeGreaterThanOrEqual( 220 );
		expect( desktopPanel.width ).toBeLessThanOrEqual( 300 );
		expect( desktopPanel.height ).toBeGreaterThanOrEqual( 160 );
		expect( desktopPanel.height ).toBeLessThanOrEqual( 250 );
		const normalUnitStyle = await unit.evaluate( ( element ) => {
			const style = getComputedStyle( element );
			return { backgroundColor: style.backgroundColor, borderTopWidth: style.borderTopWidth };
		} );
		expect( normalUnitStyle.backgroundColor ).toBe( 'rgba(0, 0, 0, 0)' );
		expect( normalUnitStyle.borderTopWidth ).toBe( '0px' );

		await unit.focus();
		expect( await unit.evaluate( ( element ) => getComputedStyle( element ).outlineStyle ) ).not.toBe( 'none' );
		await page.keyboard.press( 'Enter' );
		await expect( unit ).toHaveText( 'mph' );
		await unit.blur();
		await game.screenshot( 'speedometer-mph-desktop' );

		await unit.focus();
		await page.keyboard.press( 'Space' );
		await expect( unit ).toHaveText( 'km/h' );
		await unit.blur();
		await game.screenshot( 'speedometer-kmh-desktop' );

		await page.setViewportSize( { width: 844, height: 390 } );
		const hitArea = await unit.evaluate( ( element ) => {
			const style = getComputedStyle( element, '::before' );
			return { width: Number.parseFloat( style.width ), height: Number.parseFloat( style.height ) };
		} );
		expect( hitArea.width ).toBeGreaterThanOrEqual( 48 );
		expect( hitArea.height ).toBeGreaterThanOrEqual( 48 );
		const mobilePanel = await page.getByTestId( 'speedometer' ).boundingBox();
		await expect( page.locator( '#editor-link' ) ).toBeHidden();
		expect( mobilePanel.width ).toBeGreaterThanOrEqual( 140 );
		expect( mobilePanel.width ).toBeLessThanOrEqual( 160 );
		expect( mobilePanel.y + mobilePanel.height ).toBeLessThanOrEqual( 390 );
		await game.screenshot( 'speedometer-kmh-mobile' );
	} );
} );
