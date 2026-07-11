import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath( new URL( '..', import.meta.url ) );
const budgetsPath = join( rootDir, 'config', 'build-budgets.json' );

const VARIANT = process.env.BUILD_VARIANT || process.argv[ 2 ] || 'standalone';
const distDir = join( rootDir, 'dist', VARIANT );

/**
 * @param {string} filePath
 */
function gzipSize( filePath ) {
	return gzipSync( readFileSync( filePath ) ).length;
}

function collectFiles( dir, files = [] ) {
	if ( ! existsSync( dir ) ) return files;
	for ( const entry of readdirSync( dir ) ) {
		const full = join( dir, entry );
		if ( statSync( full ).isDirectory() ) {
			collectFiles( full, files );
		} else if ( ! entry.endsWith( '.map' ) ) {
			files.push( full );
		}
	}
	return files;
}

function categoryFor( rel ) {
	if ( rel.includes( '/models/' ) || rel.endsWith( '.glb' ) ) return 'models';
	if ( rel.includes( '/audio/' ) || /\.(ogg|mp3|wav)$/i.test( rel ) ) return 'audio';
	if ( /\.(js|mjs)$/i.test( rel ) || rel.includes( '/assets/' ) ) return 'javascript';
	return 'other';
}

async function main() {
	if ( ! existsSync( distDir ) ) {
		console.error( `check-build-size: missing ${ relative( rootDir, distDir ) } — run npm run build:${ VARIANT } first` );
		process.exit( 1 );
	}

	const files = collectFiles( distDir );
	const rows = [];

	let totalRaw = 0;
	const byCategory = { models: 0, audio: 0, javascript: 0, other: 0 };

	for ( const file of files ) {
		const rel = relative( distDir, file ).split( '\\' ).join( '/' );
		const raw = statSync( file ).size;
		const gzip = gzipSize( file );
		const category = categoryFor( rel );
		totalRaw += raw;
		byCategory[ category ] += raw;
		rows.push( { rel, raw, gzip, category } );
	}

	rows.sort( ( a, b ) => b.raw - a.raw );

	const budgets = JSON.parse( readFileSync( budgetsPath, 'utf8' ) );
	const budget = budgets[ VARIANT ] ?? budgets.standalone;

	console.log( `check-build-size: variant=${ VARIANT }` );
	console.log( `  directory: ${ relative( rootDir, distDir ) }` );
	console.log( `  files: ${ files.length }` );
	console.log( `  total raw: ${ ( totalRaw / 1024 / 1024 ).toFixed( 2 ) } MiB` );
	console.log( `  models: ${ ( byCategory.models / 1024 / 1024 ).toFixed( 2 ) } MiB` );
	console.log( `  audio: ${ ( byCategory.audio / 1024 / 1024 ).toFixed( 2 ) } MiB` );
	console.log( `  javascript: ${ ( byCategory.javascript / 1024 / 1024 ).toFixed( 2 ) } MiB` );
	console.log( '  largest files:' );
	for ( const row of rows.slice( 0, 10 ) ) {
		console.log( `    ${ ( row.raw / 1024 ).toFixed( 1 ) } KiB raw / ${ ( row.gzip / 1024 ).toFixed( 1 ) } KiB gzip — ${ row.rel }` );
	}

	let failed = false;
	if ( totalRaw > budget.failureBytes ) {
		console.error( `check-build-size: FAIL total ${ totalRaw } > failure ${ budget.failureBytes }` );
		failed = true;
	} else if ( totalRaw > budget.warningBytes ) {
		console.warn( `check-build-size: WARN total ${ totalRaw } > warning ${ budget.warningBytes }` );
	}

	if ( failed ) process.exit( 1 );
	console.log( 'check-build-size: PASS' );
}

main().catch( ( error ) => {
	console.error( error );
	process.exit( 1 );
} );
