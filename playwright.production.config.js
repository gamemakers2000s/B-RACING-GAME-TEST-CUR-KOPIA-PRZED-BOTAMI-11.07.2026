import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { resolvePlaywrightWorkers } from './tests/helpers/playwrightWorkers.js';

const rootDir = path.dirname( fileURLToPath( import.meta.url ) );
const viteBin = path.join( rootDir, 'node_modules', 'vite', 'bin', 'vite.js' );
const variant = 'standalone';
const standaloneIndex = path.join( rootDir, 'dist', 'standalone', 'index.html' );

if ( ! existsSync( standaloneIndex ) ) {
	console.error(
		'Missing dist/standalone/index.html. Run: npm run build:standalone (public test:e2e:prod builds first; :reuse expects validate:base output)',
	);
	process.exit( 1 );
}

function viteCommand( args ) {
	return `node "${ viteBin }" ${ args.join( ' ' ) }`;
}

export default defineConfig( {
	testDir: 'tests/e2e',
	fullyParallel: true,
	forbidOnly: Boolean( process.env.CI ),
	retries: process.env.CI ? 1 : 0,
	workers: resolvePlaywrightWorkers(),
	reporter: [
		[ 'list' ],
		[ 'html', { open: 'never' } ],
	],
	outputDir: 'test-results',
	timeout: 120_000,
	expect: {
		timeout: 15_000,
	},
	use: {
		baseURL: 'http://127.0.0.1:4173',
		viewport: { width: 1280, height: 720 },
		screenshot: 'only-on-failure',
		trace: 'on-first-retry',
		video: 'off',
	},
	projects: [
		{
			name: 'chromium',
			testIgnore: '**/touch-input.spec.js',
			use: {
				...devices[ 'Desktop Chrome' ],
				launchOptions: {
					args: [
						'--use-angle=swiftshader',
						'--enable-unsafe-swiftshader',
					],
				},
			},
		},
		{
			name: 'mobile',
			testMatch: '**/touch-input.spec.js',
			use: {
				...devices[ 'iPhone 13' ],
				browserName: 'chromium',
				launchOptions: {
					args: [
						'--use-angle=swiftshader',
						'--enable-unsafe-swiftshader',
					],
				},
			},
		},
	],
	webServer: {
		command: viteCommand( [ 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort', '--mode', variant ] ),
		url: 'http://127.0.0.1:4173',
		reuseExistingServer: false,
		timeout: 120_000,
		env: { ...process.env, VITE_HTTPS: '0' },
	},
} );
