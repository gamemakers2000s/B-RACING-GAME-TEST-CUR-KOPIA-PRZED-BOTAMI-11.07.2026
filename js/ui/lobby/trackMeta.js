import { loadTrackIndex, loadTrackMapResult } from '../../maps/TrackMap.js';
import { CELL_RAW, GRID_SCALE } from '../../Track.js';

/**
 * @typedef {{
 *   id: string,
 *   name: string,
 *   layout: 'circuit' | 'point-to-point',
 *   valid: boolean,
 *   cells: [number, number, string, number][],
 *   path: [number, number, string, number][],
 *   checkpoints: { gx: number, gz: number, orient: number }[],
 *   lengthMeters: number,
 *   cornerCount: number,
 *   difficulty: 'easy' | 'medium' | 'hard',
 * }} TrackMeta
 */

const CELL_SIZE = CELL_RAW * GRID_SCALE;

/**
 * One-pass length estimate along the validator's ordered path.
 * Straights / finish / bump cells contribute one cell of travel; corners
 * contribute a quarter-circle arc with a half-cell radius.
 *
 * @param {[number, number, string, number][]} path
 * @returns {number}
 */
export function estimatePathLengthMeters( path ) {
	let length = 0;
	for ( const cell of path ) {
		const type = Array.isArray( cell ) ? cell[ 2 ] : '';
		length += type === 'track-corner' ? ( Math.PI / 2 ) * ( CELL_SIZE / 2 ) : CELL_SIZE;
	}
	return Math.round( length );
}

/**
 * Layout-derived difficulty heuristic (no per-track data exists — this is a
 * documented estimate, not hand-tagged content). Twisty tracks score harder;
 * long twisty tracks score hardest.
 *
 * @param {number} cornerCount
 * @param {number} pathCells
 * @returns {'easy' | 'medium' | 'hard'}
 */
export function deriveTrackDifficulty( cornerCount, pathCells ) {
	if ( pathCells <= 0 ) return 'easy';
	const density = cornerCount / pathCells;
	if ( density >= 0.45 || ( density >= 0.35 && pathCells >= 24 ) ) return 'hard';
	if ( density <= 0.2 && pathCells <= 16 ) return 'easy';
	return 'medium';
}

/**
 * @param {string} id
 * @returns {Promise<TrackMeta>}
 */
export async function loadTrackMeta( id ) {
	const result = await loadTrackMapResult( id );
	if ( ! result.ok || ! result.map ) {
		return {
			id,
			name: id,
			layout: 'circuit',
			valid: false,
			cells: [],
			path: [],
			checkpoints: [],
			lengthMeters: 0,
			cornerCount: 0,
			difficulty: 'easy',
		};
	}
	const map = result.map;
	const path = Array.isArray( result.validation.path ) ? result.validation.path : [];
	const source = path.length > 0 ? path : map.cells;
	const cornerCount = source.filter( ( cell ) => cell[ 2 ] === 'track-corner' ).length;
	return {
		id: map.id,
		name: map.name || map.id,
		layout: map.layout === 'point-to-point' ? 'point-to-point' : 'circuit',
		valid: true,
		cells: map.cells,
		path: source,
		checkpoints: Array.isArray( map.checkpoints ) ? map.checkpoints : [],
		lengthMeters: estimatePathLengthMeters( source ),
		cornerCount,
		difficulty: deriveTrackDifficulty( cornerCount, source.length ),
	};
}

/**
 * Library metadata for the track picker. Invalid tracks stay listed (disabled)
 * so the picker never hides validation problems.
 *
 * @param {string} currentTrackId
 * @returns {Promise<TrackMeta[]>}
 */
export async function loadTrackMetaList( currentTrackId ) {
	const entries = await loadTrackIndex();
	const ids = entries
		.map( ( entry ) => entry.id )
		.filter( ( id ) => id !== '__draft__' );
	if ( currentTrackId && ! ids.includes( currentTrackId ) && currentTrackId !== '__draft__' ) {
		ids.unshift( currentTrackId );
	}
	const metas = await Promise.all( ids.map( ( id ) => loadTrackMeta( id ) ) );
	return metas;
}
