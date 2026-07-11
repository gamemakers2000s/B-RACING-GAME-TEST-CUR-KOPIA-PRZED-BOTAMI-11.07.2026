import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const rootDir = fileURLToPath( new URL( '../..', import.meta.url ) );
const budgetsPath = join( rootDir, 'config', 'build-budgets.json' );

/**
 * @param {string} [variant]
 */
export function getBuildBudget( variant = 'standalone' ) {
	const budgets = JSON.parse( readFileSync( budgetsPath, 'utf8' ) );
	return budgets[ variant ] ?? budgets.standalone;
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} path
 */
export async function trackInitialPayload( page, path = '/?mute=1&seed=123' ) {
	/** @type {{ url: string, size: number }[]} */
	const transfers = [];

	page.on( 'response', async ( response ) => {
		const request = response.request();
		if ( request.resourceType() === 'document' ) return;
		try {
			const body = await response.body();
			transfers.push( { url: response.url(), size: body.length } );
		} catch { /* aborted */ }
	} );

	await page.goto( path, { waitUntil: 'domcontentloaded', timeout: 120_000 } );
	await page.waitForFunction( () => window.__GAME_READY__ === true, { timeout: 120_000 } );

	const totalBytes = transfers.reduce( ( sum, item ) => sum + item.size, 0 );
	return { transfers, totalBytes };
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} path
 * @param {string} allowedHost
 */
export async function collectRequestHosts( page, path = '/?mute=1&seed=123', allowedHost = '127.0.0.1:4173' ) {
	/** @type {string[]} */
	const hosts = [];

	page.on( 'request', ( request ) => {
		const url = request.url();
		if ( url.startsWith( 'data:' ) || url.startsWith( 'blob:' ) ) return;
		try {
			const { host } = new URL( url );
			if ( host !== allowedHost ) hosts.push( url );
		} catch {
			hosts.push( url );
		}
	} );

	await page.goto( path, { waitUntil: 'domcontentloaded', timeout: 120_000 } );
	await page.waitForFunction( () => window.__GAME_READY__ === true, { timeout: 120_000 } );
	await page.evaluate( () => {
		if ( window.__GAME_DEBUG__ ) window.__GAME_DEBUG__.step( 5 );
	} );

	return hosts;
}
