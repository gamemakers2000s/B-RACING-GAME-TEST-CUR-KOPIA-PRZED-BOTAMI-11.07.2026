/* global window */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { PLAYER_VEHICLES } from '../js/settings/PlayerVehicles.js';

process.env.VITE_HTTPS = '0';
const { createServer } = await import( 'vite' );

const vehicleIds = PLAYER_VEHICLES.map( ( vehicle ) => vehicle.id );

const outputDir = join( 'public', 'ui', 'vehicles' );
mkdirSync( outputDir, { recursive: true } );

const server = await createServer( {
	server: { host: '127.0.0.1', port: 4176, strictPort: true },
} );
await server.listen();
const browser = await chromium.launch( {
	args: [ '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ],
} );

try {
	const page = await browser.newPage( { viewport: { width: 480, height: 270 } } );
	await page.goto( 'http://127.0.0.1:4176/scripts/vehicle-preview-page.html' );
	await page.waitForFunction( () => /** @type {any} */ ( window ).__PREVIEW_READY__ === true );
	for ( const id of vehicleIds ) {
		const dataUrl = await page.evaluate(
			( vehicleId ) => /** @type {any} */ ( window ).renderVehiclePreview( vehicleId ),
			id,
		);
		const bytes = Buffer.from( dataUrl.split( ',' )[ 1 ], 'base64' );
		const path = join( outputDir, `${ id }.webp` );
		writeFileSync( path, bytes );
		if ( bytes.byteLength > 80 * 1024 ) {
			throw new Error( `${ id } preview is ${ bytes.byteLength } bytes (limit: 81920)` );
		}
		console.log( `${ id }: ${ bytes.byteLength } bytes` );
	}
	await page.close();
} finally {
	await browser.close();
	await server.close();
}
