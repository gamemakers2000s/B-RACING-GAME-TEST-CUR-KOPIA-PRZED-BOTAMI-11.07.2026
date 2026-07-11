import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig( {
	base: './',
	build: {
		outDir: 'dist',
		sourcemap: false,
		rollupOptions: {
			input: {
				main: resolve( __dirname, 'index.html' ),
				editor: resolve( __dirname, 'editor.html' ),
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
} );
