import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_GAME_QUERY, DEFAULT_SEED, SCREENSHOT_DIR } from './constants.js';

mkdirSync( SCREENSHOT_DIR, { recursive: true } );

export class GamePage {

	/**
	 * @param {import('@playwright/test').Page} page
	 */
	constructor( page ) {
		this.page = page;
	}

	/**
	 * @param {{
	 *   seed?: number,
	 *   map?: string,
	 *   query?: Record<string, string>,
	 *   path?: string,
	 * }} [options]
	 */
	async open( options = {} ) {
		const params = new URLSearchParams( {
			...DEFAULT_GAME_QUERY,
			seed: String( options.seed ?? DEFAULT_SEED ),
			...( options.query ?? {} ),
		} );

		if ( options.map ) {
			params.set( 'map', options.map );
		}

		const path = options.path ?? '/';
		await this.page.goto( `${ path }?${ params.toString() }`, {
			waitUntil: 'domcontentloaded',
			timeout: 120_000,
		} );
		await this.waitUntilReady();
	}

	async waitUntilReady() {
		await this.page.waitForFunction(
			() => window.__GAME_READY__ === true,
			{ timeout: 120_000 },
		);
		await this.page.waitForFunction(
			() => window.__GAME_DEBUG__ != null,
			{ timeout: 30_000 },
		);
	}

	async getState() {
		return this.page.evaluate( () => window.__GAME_DEBUG__.getState() );
	}

	async getErrors() {
		return this.page.evaluate( () => window.__GAME_DEBUG__.getErrors() );
	}

	async getPhysicsInfo() {
		return this.page.evaluate( () => window.__GAME_DEBUG__.getPhysicsInfo() );
	}

	async induceFallForTest() {
		await this.page.evaluate( () => window.__GAME_DEBUG__.induceFallForTest() );
	}

	/**
	 * @param {import('../../js/core/InputFormat.js').NormalizedInput} input
	 */
	async setInput( input ) {
		await this.page.evaluate( ( value ) => {
			window.__GAME_DEBUG__.setInput( value );
		}, input );
	}

	async clearInput() {
		await this.page.evaluate( () => window.__GAME_DEBUG__.clearInput() );
	}

	/**
	 * @param {number} frames
	 */
	async step( frames ) {
		await this.page.evaluate( ( n ) => {
			window.__GAME_DEBUG__.step( n );
		}, frames );
	}

	async restart() {
		await this.page.evaluate( () => window.__GAME_DEBUG__.restart() );
	}

	async resetBestLap() {
		await this.page.evaluate( () => window.__GAME_DEBUG__.resetBestLap() );
	}

	async pause() {
		await this.page.evaluate( () => window.__GAME_DEBUG__.pause() );
	}

	async resume() {
		await this.page.evaluate( () => window.__GAME_DEBUG__.resume() );
	}

	async destroyGame() {
		await this.page.evaluate( () => window.__GAME_DEBUG__.destroyGame() );
	}

	async rebootGame() {
		await this.page.evaluate( async () => {
			await window.__GAME_DEBUG__.rebootGame();
		} );
		await this.waitUntilReady();
	}

	async focusCanvas() {
		const canvas = this.page.locator( 'canvas' ).first();
		await canvas.click( { position: { x: 640, y: 360 } } );
	}

	async prepareScreenshot() {
		await this.page.evaluate( ( seed ) => {
			window.__GAME_DEBUG__.setSeed( seed );

			const timer = document.getElementById( 'lap-timer' );
			if ( timer ) timer.style.visibility = 'hidden';
		}, DEFAULT_SEED );

		await this.resume();
		await this.step( 0 );
		await this.pause();
	}

	/**
	 * @param {string} name
	 */
	async screenshot( name ) {
		await this.prepareScreenshot();
		const filePath = join( SCREENSHOT_DIR, `${ name }.png` );
		await this.page.screenshot( { path: filePath } );
		return filePath;
	}

}
