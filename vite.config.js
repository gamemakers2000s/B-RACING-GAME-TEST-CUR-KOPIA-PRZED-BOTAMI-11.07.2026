import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath( new URL( '.', import.meta.url ) );
const BUILD_VARIANTS = [ 'standalone', 'poki', 'crazygames' ];

export default defineConfig( ( { mode } ) => {
	const variant = BUILD_VARIANTS.includes( mode ) ? mode : 'standalone';

	return {
		base: './',
		define: {
			__BUILD_VARIANT__: JSON.stringify( variant ),
		},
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
