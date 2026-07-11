import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe( 'repository baseline', () => {
	it( 'has index.html and editor.html', () => {
		expect( existsSync( join( root, 'index.html' ) ) ).toBe( true );
		expect( existsSync( join( root, 'editor.html' ) ) ).toBe( true );
	} );

	it( 'has required public asset directories', () => {
		for ( const dir of [ 'audio', 'models', 'sprites', 'js' ] ) {
			expect( existsSync( join( root, 'public', dir ) ) ).toBe( true );
		}
	} );

	it( 'pins three and crashcat versions', () => {
		const pkg = JSON.parse( readFileSync( join( root, 'package.json' ), 'utf8' ) );
		expect( pkg.dependencies.three ).toBe( '0.185.1' );
		expect( pkg.dependencies.crashcat ).toBe( '0.0.3' );
	} );

	it( 'does not use CDN import maps in HTML entrypoints', () => {
		for ( const file of [ 'index.html', 'editor.html' ] ) {
			const html = readFileSync( join( root, file ), 'utf8' );
			expect( html ).not.toMatch( /importmap/i );
			expect( html ).not.toContain( 'cdn.jsdelivr.net' );
			expect( html ).not.toContain( 'esm.sh' );
		}
	} );

	it( 'resolves three from local node_modules', () => {
		const threePkg = JSON.parse( readFileSync( join( root, 'node_modules/three/package.json' ), 'utf8' ) );
		expect( threePkg.version ).toBe( '0.185.1' );
	} );
} );
