import { mkdtempSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { describe, expect, it } from 'vitest';
import { scanFileContent, scanProductionSources } from '../../scripts/check-no-cdn.mjs';

describe( 'check-no-cdn scanner', () => {
	function tempRoot() {
		const root = mkdtempSync( join( tmpdir(), 'cdn-scan-' ) );
		mkdirSync( join( root, 'js' ), { recursive: true } );
		mkdirSync( join( root, 'public', 'js' ), { recursive: true } );
		mkdirSync( join( root, 'scripts' ), { recursive: true } );
		writeFileSync( join( root, 'index.html' ), '<!doctype html><html></html>' );
		writeFileSync( join( root, 'editor.html' ), '<!doctype html><html></html>' );
		writeFileSync( join( root, 'vite.config.js' ), 'export default {};\n' );
		return root;
	}

	it( 'fails on static HTTPS import', () => {
		const errors = scanFileContent( 'js/bad.js', "import x from 'https://example.com/x.js';\n" );
		expect( errors.length ).toBeGreaterThan( 0 );
	} );

	it( 'fails on dynamic HTTPS import', () => {
		const errors = scanFileContent( 'js/bad.js', "import('https://example.com/x.js');\n" );
		expect( errors.length ).toBeGreaterThan( 0 );
	} );

	it( 'fails on dynamic HTTPS import using a template literal', () => {
		const errors = scanFileContent(
			'js/bad.js',
			'import(`https://example.com/x.js`);\n'
		);
		expect( errors.length ).toBeGreaterThan( 0 );
	} );

	it( 'fails on Worker HTTPS URL using a template literal', () => {
		const errors = scanFileContent(
			'js/bad.js',
			'new Worker(`https://example.com/worker.js`);\n'
		);
		expect( errors.length ).toBeGreaterThan( 0 );
	} );

	it( 'fails on AudioWorklet HTTPS URL using a template literal', () => {
		const errors = scanFileContent(
			'js/bad.js',
			'audioContext.audioWorklet.addModule(`https://example.com/worklet.js`);\n'
		);
		expect( errors.length ).toBeGreaterThan( 0 );
	} );

	it( 'fails on a remote re-export', () => {
		const errors = scanFileContent(
			'js/bad.js',
			"export { value } from 'https://example.com/module.js';\n"
		);
		expect( errors.length ).toBeGreaterThan( 0 );
	} );

	it( 'fails on HTTPS import in public/js', () => {
		const root = tempRoot();
		writeFileSync( join( root, 'public', 'js', 'bad.js' ), "import('https://example.com/worklet.js');\n" );
		const errors = scanProductionSources( root );
		expect( errors.some( ( e ) => e.includes( 'public/js/bad.js' ) ) ).toBe( true );
	} );

	it( 'fails on cdn.jsdelivr.net', () => {
		const errors = scanFileContent( 'js/bad.js', "const u = 'https://cdn.jsdelivr.net/npm/three';\n" );
		expect( errors.some( ( e ) => e.includes( 'cdn.jsdelivr.net' ) ) ).toBe( true );
	} );

	it( 'fails on esm.sh', () => {
		const errors = scanFileContent( 'js/bad.js', "import x from 'https://esm.sh/three';\n" );
		expect( errors.some( ( e ) => e.includes( 'esm.sh' ) ) ).toBe( true );
	} );

	it( 'passes on relative local imports', () => {
		const root = tempRoot();
		writeFileSync( join( root, 'js', 'ok.js' ), "import x from './Vehicle.js';\n" );
		const errors = scanProductionSources( root );
		expect( errors ).toEqual( [] );
	} );

	it( 'passes on documentation anchor links', () => {
		const root = tempRoot();
		writeFileSync(
			join( root, 'index.html' ),
			'<a href="https://github.com/example/repo">GitHub</a>\n'
		);
		const errors = scanProductionSources( root );
		expect( errors ).toEqual( [] );
	} );
} );
