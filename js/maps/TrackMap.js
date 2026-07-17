/**
 * @typedef {[number, number, string, number]} GridCell
 */

/**
 * @typedef {{
 *   gx: number,
 *   gz: number,
 *   orient: number,
 * }} TrackCheckpoint
 */

/**
 * @typedef {{
 *   id: string,
 *   name: string,
 *   cells: GridCell[],
 *   checkpoints: TrackCheckpoint[],
 * }} TrackMap
 */

const ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;

/**
 * @param {string} id
 * @returns {boolean}
 */
export function isValidTrackId( id ) {
	return id === '__draft__' || ID_RE.test( id );
}

/**
 * @param {unknown} raw
 * @returns {TrackMap | null}
 */
export function parseTrackMap( raw ) {
	if ( ! raw || typeof raw !== 'object' ) return null;
	const data = /** @type {Record<string, unknown>} */ ( raw );
	if ( typeof data.id !== 'string' || ! isValidTrackId( data.id ) ) return null;
	if ( typeof data.name !== 'string' || ! data.name.trim() ) return null;
	if ( ! Array.isArray( data.cells ) || data.cells.length === 0 ) return null;

	/** @type {GridCell[]} */
	const cells = [];
	for ( const entry of data.cells ) {
		if ( ! Array.isArray( entry ) || entry.length < 4 ) return null;
		const gx = Number( entry[ 0 ] );
		const gz = Number( entry[ 1 ] );
		const type = entry[ 2 ];
		const orient = Number( entry[ 3 ] );
		if ( ! Number.isInteger( gx ) || ! Number.isInteger( gz ) ) return null;
		if ( typeof type !== 'string' || ! type.startsWith( 'track-' ) ) return null;
		if ( ! Number.isFinite( orient ) ) return null;
		cells.push( [ gx, gz, type, orient ] );
	}

	/** @type {TrackCheckpoint[]} */
	const checkpoints = [];
	if ( data.checkpoints !== undefined ) {
		if ( ! Array.isArray( data.checkpoints ) ) return null;
		for ( const cp of data.checkpoints ) {
			if ( ! cp || typeof cp !== 'object' ) return null;
			const row = /** @type {Record<string, unknown>} */ ( cp );
			const gx = Number( row.gx );
			const gz = Number( row.gz );
			const orient = Number( row.orient );
			if ( ! Number.isInteger( gx ) || ! Number.isInteger( gz ) || ! Number.isFinite( orient ) ) {
				return null;
			}
			checkpoints.push( { gx, gz, orient } );
		}
	}

	return {
		id: data.id,
		name: data.name.trim(),
		cells,
		checkpoints,
	};
}

/**
 * @param {string} id
 * @returns {Promise<TrackMap | null>}
 */
export async function loadTrackMap( id ) {
	if ( id === '__draft__' ) {
		try {
			const raw = localStorage.getItem( 'racing.track.draft' );
			if ( ! raw ) return null;
			return parseTrackMap( JSON.parse( raw ) );
		} catch {
			return null;
		}
	}
	if ( typeof id !== 'string' || ! ID_RE.test( id ) ) return null;
	try {
		const res = await fetch( `./maps/${ encodeURIComponent( id ) }.json`, { cache: 'no-cache' } );
		if ( ! res.ok ) return null;
		return parseTrackMap( await res.json() );
	} catch {
		return null;
	}
}

/**
 * @param {TrackMap} map
 */
export function storeDraftTrackMap( map ) {
	try {
		localStorage.setItem( 'racing.track.draft', JSON.stringify( {
			id: '__draft__',
			name: map.name || 'Draft',
			cells: map.cells,
			checkpoints: map.checkpoints ?? [],
		} ) );
	} catch { /* ignore */ }
}

/**
 * @returns {Promise<{ id: string, name: string }[]>}
 */
export async function loadTrackIndex() {
	try {
		const res = await fetch( './maps/index.json', { cache: 'no-cache' } );
		if ( ! res.ok ) return [];
		const raw = await res.json();
		if ( ! Array.isArray( raw ) ) return [];
		return raw.filter( ( entry ) => (
			entry
			&& typeof entry === 'object'
			&& typeof entry.id === 'string'
			&& typeof entry.name === 'string'
			&& ID_RE.test( entry.id )
		) );
	} catch {
		return [];
	}
}

/**
 * @param {TrackMap} map
 * @returns {string}
 */
export function serializeTrackMap( map ) {
	return JSON.stringify( {
		id: map.id,
		name: map.name,
		cells: map.cells,
		checkpoints: map.checkpoints ?? [],
	}, null, '\t' );
}
