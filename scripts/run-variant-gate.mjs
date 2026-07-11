import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath( new URL( '..', import.meta.url ) );
const ALLOWED = [ 'standalone', 'poki', 'crazygames' ];
const variant = process.argv[ 2 ];

if ( ! ALLOWED.includes( variant ) ) {
	console.error( `Usage: node scripts/run-variant-gate.mjs <${ ALLOWED.join( '|' ) }>` );
	process.exit( 1 );
}

/**
 * @param {string} command
 * @param {string[]} args
 * @param {NodeJS.ProcessEnv} [extraEnv]
 */
function run( command, args, extraEnv = {} ) {
	const result = spawnSync( command, args, {
		cwd: rootDir,
		stdio: 'inherit',
		shell: true,
		env: { ...process.env, ...extraEnv },
	} );

	if ( result.status !== 0 ) {
		process.exit( result.status ?? 1 );
	}
}

run( 'npm', [ 'run', `build:${ variant }` ] );

run(
	'npx',
	[
		'playwright', 'test', '-c', 'playwright.production.config.js',
		'tests/e2e/initial-payload.spec.js',
		'tests/e2e/external-requests.spec.js',
	],
	{ BUILD_VARIANT: variant },
);

console.log( `run-variant-gate: ${ variant } PASS` );
