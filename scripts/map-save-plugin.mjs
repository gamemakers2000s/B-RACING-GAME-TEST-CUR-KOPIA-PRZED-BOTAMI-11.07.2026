import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve, basename } from 'node:path';
import { validateTrackMap } from '../js/maps/TrackValidator.js';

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
					const validation = validateTrackMap( body );
					if ( ! validation.valid || ! validation.map ) {
						res.statusCode = 422;
						res.setHeader( 'Content-Type', 'application/json' );
						res.end( JSON.stringify( {
							ok: false,
							diagnostics: validation.errors,
						} ) );
						return;
					}
					const map = validation.map;

					await mkdir( mapsDir, { recursive: true } );
					const filePath = resolve( mapsDir, `${ map.id }.json` );
					const payload = {
						id: map.id,
						name: map.name,
						layout: map.layout,
						cells: map.cells,
						checkpoints: map.checkpoints,
					};
					await writeFile( filePath, `${ JSON.stringify( payload, null, '\t' ) }\n`, 'utf8' );

					const indexPath = resolve( mapsDir, 'index.json' );
					/** @type {{ id: string, name: string }[]} */
					let index = [];
					try {
						index = JSON.parse( await readFile( indexPath, 'utf8' ) );
						if ( ! Array.isArray( index ) ) index = [];
					} catch { /* empty */ }

					const existing = index.findIndex( ( e ) => e && e.id === map.id );
					const entry = { id: map.id, name: map.name };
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
