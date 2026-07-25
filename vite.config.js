import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mapSavePlugin } from './scripts/map-save-plugin.mjs';

const rootDir = fileURLToPath( new URL( '.', import.meta.url ) );
const BUILD_VARIANT = 'standalone';
// HTTPS by default so LAN hosts are a secure context (AudioWorklet / engine synth).
// Opt out for automated gates: VITE_HTTPS=0
const useHttps = process.env.VITE_HTTPS !== '0';

export default defineConfig( ( { command } ) => {
	const variant = BUILD_VARIANT;
	/** @type {import('vite').PluginOption[]} */
	const plugins = [];
	if ( command === 'serve' ) plugins.push( mapSavePlugin( rootDir ) );
	if ( useHttps ) plugins.push( basicSsl() );

	return {
		base: './',
		define: {
			__BUILD_VARIANT__: JSON.stringify( variant ),
		},
		plugins,
		build: {
			outDir: `dist/${ variant }`,
			sourcemap: false,
			rollupOptions: {
				input: {
					main: resolve( rootDir, 'index.html' ),
					editor: resolve( rootDir, 'editor.html' ),
				},
			},
		},
		server: {
			host: '0.0.0.0',
			port: 4173,
			strictPort: true,
		},
		preview: {
			host: '0.0.0.0',
			port: 4173,
			strictPort: true,
		},
	};
} );
