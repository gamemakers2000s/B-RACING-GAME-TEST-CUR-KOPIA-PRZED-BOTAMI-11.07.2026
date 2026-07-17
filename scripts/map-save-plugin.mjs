import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve, basename } from 'node:path';

const ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;

/**
 * Dev-only middleware: POST /__save-map with TrackMap JSON → public/maps/{id}.json
 * and upsert public/maps/index.json.
 * @param {string} rootDir
 */
export function mapSavePlugin( rootDir ) {
	const mapsDir = resolve( rootDir, 'public/maps' );

	return {
		name: 'racing-map-save',
		configureServer( server ) {
			server.middlewares.use( async ( req, res, next ) => {
				if ( req.method !== 'POST' || req.url !== '/__save-map' ) {
					next();
					return;
				}

				try {
					const chunks = [];
					for await ( const chunk of req ) chunks.push( chunk );
					const body = JSON.parse( Buffer.concat( chunks ).toString( 'utf8' ) );
					if ( ! body || typeof body.id !== 'string' || ! ID_RE.test( body.id ) ) {
						res.statusCode = 400;
						res.end( 'Invalid track id' );
						return;
					}
					if ( typeof body.name !== 'string' || ! Array.isArray( body.cells ) ) {
						res.statusCode = 400;
						res.end( 'Invalid track payload' );
						return;
					}

					await mkdir( mapsDir, { recursive: true } );
					const filePath = resolve( mapsDir, `${ body.id }.json` );
					const payload = {
						id: body.id,
						name: body.name,
						cells: body.cells,
						checkpoints: Array.isArray( body.checkpoints ) ? body.checkpoints : [],
					};
					await writeFile( filePath, `${ JSON.stringify( payload, null, '\t' ) }\n`, 'utf8' );

					const indexPath = resolve( mapsDir, 'index.json' );
					/** @type {{ id: string, name: string }[]} */
					let index = [];
					try {
						index = JSON.parse( await readFile( indexPath, 'utf8' ) );
						if ( ! Array.isArray( index ) ) index = [];
					} catch { /* empty */ }

					const existing = index.findIndex( ( e ) => e && e.id === body.id );
					const entry = { id: body.id, name: body.name };
					if ( existing >= 0 ) index[ existing ] = entry;
					else index.push( entry );
					await writeFile( indexPath, `${ JSON.stringify( index, null, '\t' ) }\n`, 'utf8' );

					res.statusCode = 200;
					res.setHeader( 'Content-Type', 'application/json' );
					res.end( JSON.stringify( { ok: true, file: basename( filePath ) } ) );
				} catch ( err ) {
					res.statusCode = 500;
					res.end( String( err?.message || err ) );
				}
			} );
		},
	};
}
