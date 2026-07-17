import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mapSavePlugin } from './scripts/map-save-plugin.mjs';

const rootDir = fileURLToPath( new URL( '.', import.meta.url ) );
const BUILD_VARIANT = 'standalone';

export default defineConfig( ( { command } ) => {
	const variant = BUILD_VARIANT;

	return {
		base: './',
		define: {
			__BUILD_VARIANT__: JSON.stringify( variant ),
		},
		plugins: command === 'serve' ? [ mapSavePlugin( rootDir ) ] : [],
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
			host: '127.0.0.1',
			port: 4173,
			strictPort: true,
		},
		preview: {
			host: '127.0.0.1',
			port: 4173,
			strictPort: true,
		},
	};
} );
