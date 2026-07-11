import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { join, extname, relative } from 'path';
import { pathToFileURL } from 'url';

const BANNED_HOSTS = [
	'cdn.jsdelivr.net',
	'esm.sh',
];

/** Paths scanned relative to repository root. */
export const PRODUCTION_ROOTS = [
	'index.html',
	'editor.html',
	'vite.config.js',
	'js',
	'scripts',
	'public/js',
];

const REMOTE_URL_PATTERNS = [
	// Static imports, including side-effect imports.
	/import\s+(?:[\w*{}\s,$]+\s+from\s+)?(['"])https?:\/\/[^\s'"`]+\1/gi,

	// Dynamic imports using quotes or template literals.
	/import\s*\(\s*(['"`])https?:\/\/[^\s'"`]+\1\s*\)/gi,

	// Remote re-exports.
	/export\s+(?:\*\s*(?:as\s+\w+\s*)?|\{[\s\S]*?\})\s+from\s+(['"])https?:\/\/[^\s'"`]+\1/gi,

	// Worker and SharedWorker URLs.
	/new\s+(?:Shared)?Worker\s*\(\s*(['"`])https?:\/\/[^\s'"`]+\1/gi,

	// AudioWorklet module URLs.
	/\.addModule\s*\(\s*(['"`])https?:\/\/[^\s'"`]+\1/gi,

	/<script\b[^>]*\bsrc\s*=\s*["']https?:\/\/[^"']+["']/gi,
	/<link\b[^>]*\brel\s*=\s*["']modulepreload["'][^>]*\bhref\s*=\s*["']https?:\/\/[^"']+["']/gi,
	/<link\b[^>]*\bhref\s*=\s*["']https?:\/\/[^"']+["'][^>]*\brel\s*=\s*["']modulepreload["']/gi,
];

function collectFilesRecursive( dir, extensions ) {
	const files = [];
	if ( ! existsSync( dir ) ) return files;
	for ( const entry of readdirSync( dir ) ) {
		const full = join( dir, entry );
		if ( statSync( full ).isDirectory() ) {
			files.push( ...collectFilesRecursive( full, extensions ) );
		} else if ( extensions.includes( extname( entry ) ) ) {
			files.push( full );
		}
	}
	return files;
}

export function collectTargetFiles( root = process.cwd() ) {
	const targets = [];
	for ( const entry of PRODUCTION_ROOTS ) {
		const full = join( root, entry );
		if ( ! existsSync( full ) ) continue;
		if ( statSync( full ).isDirectory() ) {
			const ext = entry === 'scripts' ? [ '.mjs' ] : [ '.js' ];
			targets.push( ...collectFilesRecursive( full, ext ) );
		} else {
			targets.push( full );
		}
	}
	return targets.filter( ( file ) => {
		const rel = relative( root, file ).split( '\\' ).join( '/' );
		return rel !== 'scripts/check-no-cdn.mjs';
	} );
}

export function scanFileContent( relPath, text ) {
	const errors = [];

	for ( const host of BANNED_HOSTS ) {
		if ( text.includes( host ) ) {
			errors.push( `${relPath}: banned CDN host "${host}"` );
		}
	}

	for ( const pattern of REMOTE_URL_PATTERNS ) {
		pattern.lastIndex = 0;
		let match;
		while ( ( match = pattern.exec( text ) ) !== null ) {
			errors.push( `${relPath}: unapproved remote resource ${match[ 0 ].trim()}` );
		}
	}

	if ( /<script[^>]*type\s*=\s*["']importmap["'][^>]*>/i.test( text ) ) {
		const importMapBody = text.match( /<script[^>]*type\s*=\s*["']importmap["'][^>]*>([\s\S]*?)<\/script>/i );
		if ( importMapBody && /https?:\/\//i.test( importMapBody[ 1 ] ) ) {
			errors.push( `${relPath}: import map references remote http(s) URL` );
		}
	}

	if ( /type\s*=\s*["']importmap["']/i.test( text ) && /"imports"\s*:\s*\{[\s\S]*?https?:\/\//i.test( text ) ) {
		const already = errors.some( ( e ) => e.includes( 'import map' ) );
		if ( ! already ) {
			errors.push( `${relPath}: import map references remote http(s) URL` );
		}
	}

	return errors;
}

export function scanProductionSources( root = process.cwd() ) {
	const errors = [];
	for ( const file of collectTargetFiles( root ) ) {
		const rel = relative( root, file ).split( '\\' ).join( '/' );
		const text = readFileSync( file, 'utf8' );
		errors.push( ...scanFileContent( rel, text ) );
	}
	return errors;
}

function runCli() {
	const errors = scanProductionSources();
	if ( errors.length ) {
		console.error( 'check-no-cdn failed:\n' + errors.map( ( e ) => `  - ${e}` ).join( '\n' ) );
		process.exit( 1 );
	}
	console.log( 'check-no-cdn: no banned CDN imports in production sources' );
}

const isMain = process.argv[ 1 ]
	&& pathToFileURL( process.argv[ 1 ] ).href === import.meta.url;

if ( isMain ) {
	runCli();
}
