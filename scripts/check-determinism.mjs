import { spawn } from 'child_process';
import { once } from 'events';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build as viteBuild } from 'vite';
import { chromium } from '@playwright/test';

const projectRoot = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '..' );
const viteBin = fileURLToPath( new URL( '../node_modules/vite/bin/vite.js', import.meta.url ) );
const STANDALONE_INDEX = path.join( projectRoot, 'dist', 'standalone', 'index.html' );
const reuseBuild = process.argv.includes( '--reuse-build' );

const DEV_PORT = 4175;
const PREVIEW_PORT = 4176;
const DEV_BASE = `http://127.0.0.1:${ DEV_PORT }`;
const PREVIEW_BASE = `http://127.0.0.1:${ PREVIEW_PORT }`;
const EPSILON = 0.0001;
const GAME_URL = `${ DEV_BASE }/?test=1&debug=1&mute=1&seed=123`;

const CHROMIUM_ARGS = [
	'--use-angle=swiftshader',
	'--enable-unsafe-swiftshader',
];

function sleep( ms ) {
	return new Promise( ( resolve ) => setTimeout( resolve, ms ) );
}

function startDevServer() {
	return spawn(
		process.execPath,
		[
			viteBin,
			'--host', '127.0.0.1',
			'--port', String( DEV_PORT ),
			'--strictPort',
		],
		{
			cwd: projectRoot,
			shell: false,
			stdio: 'ignore',
			env: { ...process.env, FORCE_COLOR: '0', VITE_HTTPS: '0' },
		}
	);
}

function startPreviewServer() {
	return spawn(
		process.execPath,
		[
			viteBin,
			'preview',
			'--host', '127.0.0.1',
			'--port', String( PREVIEW_PORT ),
			'--strictPort',
			'--mode', 'standalone',
		],
		{
			cwd: projectRoot,
			shell: false,
			stdio: 'ignore',
			env: { ...process.env, FORCE_COLOR: '0', VITE_HTTPS: '0' },
		}
	);
}

async function runBuild() {
	await viteBuild( {
		configFile: path.join( projectRoot, 'vite.config.js' ),
		root: projectRoot,
		logLevel: 'error',
		mode: 'standalone',
	} );
}

function assertStandaloneBuild() {
	if ( ! existsSync( STANDALONE_INDEX ) ) {
		console.error(
			'check-determinism: missing dist/standalone/index.html — run npm run build:standalone or npm run validate:base first',
		);
		process.exit( 1 );
	}
}

async function waitForServer( base, proc, timeoutMs = 90000 ) {
	const start = Date.now();
	while ( Date.now() - start < timeoutMs ) {
		try {
			const res = await fetch( base );
			if ( res.ok ) return;
		} catch { /* retry */ }
		await sleep( 500 );
		if ( proc.exitCode !== null ) {
			throw new Error( `server exited with code ${ proc.exitCode }` );
		}
	}
	throw new Error( `server at ${ base } did not become ready` );
}

async function waitForGameReady( page ) {
	await page.waitForFunction( 'window.__GAME_READY__ === true', undefined, { timeout: 120000 } );
	await page.waitForFunction( 'window.__GAME_DEBUG__ != null', undefined, { timeout: 30000 } );
}

async function runScenario( page ) {
	await page.goto( GAME_URL, { waitUntil: 'domcontentloaded', timeout: 120000 } );
	await waitForGameReady( page );
	const snapshot = await page.evaluate( `(() => {
		const dbg = window.__GAME_DEBUG__;
		dbg.setInput({ steer: 0, throttle: 1, brake: 0, reverse: 0, restartPressed: false, pausePressed: false, source: 'determinism' });
		dbg.step(120);
		dbg.setInput({ steer: 1, throttle: 1, brake: 0, reverse: 0, restartPressed: false, pausePressed: false, source: 'determinism' });
		dbg.step(60);
		return dbg.captureSnapshot();
	})()` );
	const errors = await page.evaluate( 'window.__GAME_DEBUG__.getErrors()' );
	if ( errors.length > 0 ) {
		throw new Error( `getErrors() not empty after scenario: ${ JSON.stringify( errors ) }` );
	}
	return snapshot;
}

function diffSnapshots( a, b, path = '', diffs = [] ) {
	if ( typeof a === 'number' && typeof b === 'number' ) {
		if ( Math.abs( a - b ) > EPSILON ) {
			diffs.push( { path, a, b, delta: Math.abs( a - b ) } );
		}
		return diffs;
	}
	if ( Array.isArray( a ) && Array.isArray( b ) ) {
		const len = Math.max( a.length, b.length );
		for ( let i = 0; i < len; i ++ ) {
			diffSnapshots( a[ i ], b[ i ], `${ path }[${ i }]`, diffs );
		}
		return diffs;
	}
	if ( a && b && typeof a === 'object' && typeof b === 'object' ) {
		const keys = new Set( [ ...Object.keys( a ), ...Object.keys( b ) ] );
		for ( const key of keys ) {
			diffSnapshots( a[ key ], b[ key ], path ? `${ path }.${ key }` : key, diffs );
		}
		return diffs;
	}
	if ( a !== b ) {
		diffs.push( { path, a, b } );
	}
	return diffs;
}

function assertNoDiffs( a, b, label ) {
	const diffs = diffSnapshots( a, b );
	if ( diffs.length ) {
		const lines = diffs.slice( 0, 20 ).map( ( d ) =>
			`  ${ d.path }: ${ JSON.stringify( d.a ) } vs ${ JSON.stringify( d.b ) }`
		);
		throw new Error( `${ label } failed. Differences:\n${ lines.join( '\n' ) }` );
	}
}

async function shutdownServer( proc ) {
	if ( ! proc ) return;
	proc.kill( 'SIGTERM' );
	await Promise.race( [
		once( proc, 'exit' ),
		sleep( 5000 ),
	] ).catch( () => {} );
}

async function main() {
	if ( reuseBuild ) {
		assertStandaloneBuild();
	}

	let failed = false;
	/** @type {import('@playwright/test').Browser | undefined} */
	let browser;
	/** @type {import('@playwright/test').BrowserContext | undefined} */
	let context;
	/** @type {import('@playwright/test').Page | undefined} */
	let page;
	/** @type {import('child_process').ChildProcess | undefined} */
	let server;
	/** @type {import('child_process').ChildProcess | undefined} */
	let previewServer;

	try {
		server = startDevServer();
		await waitForServer( DEV_BASE, server );

		browser = await chromium.launch( { headless: true, args: CHROMIUM_ARGS } );
		context = await browser.newContext();
		page = await context.newPage();

		// A. reload determinism — two runs on one page
		const first = await runScenario( page );
		await page.reload( { waitUntil: 'networkidle' } );
		await waitForGameReady( page );
		const second = await runScenario( page );
		assertNoDiffs( first, second, 'reload determinism' );
		console.log( 'check-determinism: identical snapshots across reload (epsilon', EPSILON, ')' );

		// B. step(60) advances frame by exactly 60
		await page.goto( GAME_URL, { waitUntil: 'domcontentloaded', timeout: 120000 } );
		await waitForGameReady( page );
		await page.evaluate( `(() => {
			const dbg = window.__GAME_DEBUG__;
			dbg.resume();
			const before = dbg.captureSnapshot().frame;
			dbg.step(60);
			const after = dbg.captureSnapshot().frame;
			if ( before + 60 !== after ) {
				throw new Error( 'step(60): frame before ' + before + ' + 60 !== frame after ' + after );
			}
			const errors = dbg.getErrors();
			if ( errors.length > 0 ) throw new Error( 'getErrors not empty after step test' );
		})()` );
		console.log( 'check-determinism: step(60) frame advance OK' );

		// C. pause freezes vehicle and frame
		await page.goto( GAME_URL, { waitUntil: 'domcontentloaded', timeout: 120000 } );
		await waitForGameReady( page );
		await page.evaluate( `(() => {
			const dbg = window.__GAME_DEBUG__;
			dbg.resume();
			dbg.setInput({ steer: 0.5, throttle: 1, brake: 0, reverse: 0, restartPressed: false, pausePressed: false, source: 'determinism' });
			dbg.step(30);
			const before = dbg.captureSnapshot();
			dbg.pause();
			dbg.step(60);
			const after = dbg.captureSnapshot();
			if ( before.frame !== after.frame ) {
				throw new Error( 'pause: frame changed ' + before.frame + ' -> ' + after.frame );
			}
			const bp = before.vehicle.position;
			const ap = after.vehicle.position;
			for ( let i = 0; i < 3; i++ ) {
				if ( Math.abs( bp[i] - ap[i] ) > ${ EPSILON } ) {
					throw new Error( 'pause: vehicle position changed at index ' + i );
				}
			}
			const errors = dbg.getErrors();
			if ( errors.length > 0 ) throw new Error( 'getErrors not empty after pause test' );
		})()` );
		console.log( 'check-determinism: pause freezes frame and vehicle OK' );

		// D. restart gives identical second run
		await page.goto( GAME_URL, { waitUntil: 'domcontentloaded', timeout: 120000 } );
		await waitForGameReady( page );
		const beforeRestart = await page.evaluate( `(() => {
			const dbg = window.__GAME_DEBUG__;
			dbg.resume();
			dbg.setInput({ steer: 0, throttle: 1, brake: 0, reverse: 0, restartPressed: false, pausePressed: false, source: 'determinism' });
			dbg.step(120);
			dbg.setInput({ steer: 1, throttle: 1, brake: 0, reverse: 0, restartPressed: false, pausePressed: false, source: 'determinism' });
			dbg.step(60);
			return dbg.captureSnapshot();
		})()` );
		await page.evaluate( 'window.__GAME_DEBUG__.restart()' );
		const afterRestart = await page.evaluate( `(() => {
			const dbg = window.__GAME_DEBUG__;
			dbg.resume();
			dbg.setInput({ steer: 0, throttle: 1, brake: 0, reverse: 0, restartPressed: false, pausePressed: false, source: 'determinism' });
			dbg.step(120);
			dbg.setInput({ steer: 1, throttle: 1, brake: 0, reverse: 0, restartPressed: false, pausePressed: false, source: 'determinism' });
			dbg.step(60);
			const snap = dbg.captureSnapshot();
			const errors = dbg.getErrors();
			if ( errors.length > 0 ) throw new Error( 'getErrors not empty after restart test' );
			return snap;
		})()` );
		assertNoDiffs( beforeRestart, afterRestart, 'restart determinism' );
		console.log( 'check-determinism: restart identical rerun OK' );

		// E. localStorage namespace isolation
		const sentinelKey = 'racing.driftMarks.default';
		const sentinelValue = JSON.stringify( { v: 1, sentinel: true, t: [] } );
		await page.goto( GAME_URL, { waitUntil: 'domcontentloaded', timeout: 120000 } );
		await waitForGameReady( page );
		await page.evaluate( ( { key, value } ) => {
			localStorage.setItem( key, value );
		}, { key: sentinelKey, value: sentinelValue } );
		await page.evaluate( `(() => {
			const dbg = window.__GAME_DEBUG__;
			dbg.resume();
			dbg.setInput({ steer: 1, throttle: 1, brake: 0, reverse: 0, restartPressed: false, pausePressed: false, source: 'determinism' });
			dbg.step(180);
		})()` );
		await page.evaluate( ( { key, value } ) => {
			const current = localStorage.getItem( key );
			if ( current !== value ) {
				throw new Error( `test mode mutated normal drift-marks key ${ key }` );
			}
			for ( const storageKey of Object.keys( localStorage ) ) {
				if ( storageKey.startsWith( 'racing.test.' ) ) continue;
				if ( storageKey === key ) continue;
				if ( storageKey.startsWith( 'racing.' ) ) {
					throw new Error( `test mode wrote outside racing.test.* namespace: ${ storageKey }` );
				}
			}
		}, { key: sentinelKey, value: sentinelValue } );
		console.log( 'check-determinism: localStorage namespace isolation OK' );

		console.log( 'Example snapshot:' );
		console.log( JSON.stringify( first, null, 2 ) );

	} catch ( error ) {
		failed = true;
		console.error( 'check-determinism failed:', error );

	} finally {
		await page?.close().catch( () => {} );
		await context?.close().catch( () => {} );
		await browser?.close().catch( () => {} );
		await shutdownServer( server );
	}

	// F. production preview has no __GAME_DEBUG__
	if ( ! failed ) {
		try {
			if ( reuseBuild ) {
				assertStandaloneBuild();
				console.log( 'check-determinism: reusing existing standalone build for production preview' );
			} else {
				await runBuild();
			}
			previewServer = startPreviewServer();
			await waitForServer( PREVIEW_BASE, previewServer );

			const previewBrowser = await chromium.launch( { headless: true, args: CHROMIUM_ARGS } );
			const previewPage = await previewBrowser.newPage();
			previewPage.setDefaultTimeout( 120000 );
			await previewPage.goto( PREVIEW_BASE, { waitUntil: 'domcontentloaded', timeout: 120000 } );
			await previewPage.waitForFunction( 'window.__GAME_READY__ === true', undefined, { timeout: 120000 } );
			const hasDebug = await previewPage.evaluate( 'window.__GAME_DEBUG__ !== undefined' );
			if ( hasDebug ) {
				throw new Error( 'production preview exposes window.__GAME_DEBUG__' );
			}
			await previewPage.close();
			await previewBrowser.close();
			console.log( 'check-determinism: production preview has no __GAME_DEBUG__' );

		} catch ( error ) {
			failed = true;
			console.error( 'check-determinism production check failed:', error );

		} finally {
			await shutdownServer( previewServer );
		}
	}

	if ( failed ) {
		process.exitCode = 1;
	} else {
		console.log( 'check-determinism: all acceptance checks passed' );
	}
}

main().catch( ( error ) => {
	console.error( error );
	process.exitCode = 1;
} );
