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
 *   layout: 'circuit' | 'point-to-point',
 *   cells: GridCell[],
 *   checkpoints: TrackCheckpoint[],
 * }} TrackMap
 */

import {
	TRACK_LAYOUTS,
	isValidTrackId,
	normalizeTrackLayout,
	parseTrackMapStructure,
	validateTrackMap,
} from './TrackValidator.js';

export {
	TRACK_LAYOUTS,
	isValidTrackId,
	normalizeTrackLayout,
	validateTrackMap,
};

/**
 * @param {unknown} raw
 * @returns {TrackMap | null}
 */
export function parseTrackMap( raw ) {
	return parseTrackMapStructure( raw ).map;
}

/**
 * @typedef {{
 *   ok: boolean,
 *   status: 'ok' | 'invalid-id' | 'missing' | 'invalid-json' | 'invalid-track',
 *   map: TrackMap | null,
 *   editableMap: TrackMap | null,
 *   validation: ReturnType<typeof validateTrackMap>,
 * }} TrackMapLoadResult
 */

function emptyValidation( code, message ) {
	return {
		valid: false,
		map: null,
		layout: TRACK_LAYOUTS.CIRCUIT,
		closed: false,
		path: [],
		start: null,
		finish: null,
		errors: [ { code, message } ],
	};
}

/**
 * Load a map and preserve structured diagnostics. Topologically invalid maps
 * expose `editableMap` so the editor can open and repair them.
 *
 * @param {string} id
 * @returns {Promise<TrackMapLoadResult>}
 */
export async function loadTrackMapResult( id ) {
	if ( id === '__draft__' ) {
		try {
			const raw = localStorage.getItem( 'racing.track.draft' );
			if ( ! raw ) {
				const validation = emptyValidation( 'TRACK_NOT_FOUND', 'Draft track was not found.' );
				return {
					ok: false,
					status: 'missing',
					map: null,
					editableMap: null,
					validation,
				};
			}
			const validation = validateTrackMap( JSON.parse( raw ) );
			return {
				ok: validation.valid,
				status: validation.valid ? 'ok' : 'invalid-track',
				map: validation.valid ? validation.map : null,
				editableMap: validation.map,
				validation,
			};
		} catch {
			const validation = emptyValidation( 'INVALID_JSON', 'Draft track JSON is invalid.' );
			return {
				ok: false,
				status: 'invalid-json',
				map: null,
				editableMap: null,
				validation,
			};
		}
	}
	if ( typeof id !== 'string' || ! isValidTrackId( id ) || id === '__draft__' ) {
		const validation = emptyValidation( 'INVALID_ID', 'Track id is invalid.' );
		return {
			ok: false,
			status: 'invalid-id',
			map: null,
			editableMap: null,
			validation,
		};
	}
	try {
		const res = await fetch( `./maps/${ encodeURIComponent( id ) }.json`, { cache: 'no-cache' } );
		if ( ! res.ok ) {
			const validation = emptyValidation( 'TRACK_NOT_FOUND', `Track "${ id }" was not found.` );
			return {
				ok: false,
				status: 'missing',
				map: null,
				editableMap: null,
				validation,
			};
		}
		let raw;
		try {
			raw = await res.json();
		} catch {
			const validation = emptyValidation( 'INVALID_JSON', `Track "${ id }" contains invalid JSON.` );
			return {
				ok: false,
				status: 'invalid-json',
				map: null,
				editableMap: null,
				validation,
			};
		}
		const validation = validateTrackMap( raw );
		return {
			ok: validation.valid,
			status: validation.valid ? 'ok' : 'invalid-track',
			map: validation.valid ? validation.map : null,
			editableMap: validation.map,
			validation,
		};
	} catch {
		const validation = emptyValidation( 'TRACK_NOT_FOUND', `Track "${ id }" could not be loaded.` );
		return {
			ok: false,
			status: 'missing',
			map: null,
			editableMap: null,
			validation,
		};
	}
}

/**
 * @param {string} id
 * @returns {Promise<TrackMap | null>}
 */
export async function loadTrackMap( id ) {
	const result = await loadTrackMapResult( id );
	return result.map;
}

/**
 * @param {TrackMap} map
 */
export function storeDraftTrackMap( map ) {
	try {
		localStorage.setItem( 'racing.track.draft', JSON.stringify( {
			id: '__draft__',
			name: map.name || 'Draft',
			layout: normalizeTrackLayout( map.layout ),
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
			&& isValidTrackId( entry.id )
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
		layout: normalizeTrackLayout( map.layout ),
		cells: map.cells,
		checkpoints: map.checkpoints ?? [],
	}, null, '\t' );
}
