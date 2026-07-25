import { ORIENT_DEG, TYPE_NAMES } from '../Track.js';
import { TRACK_EXIT_DIRECTIONS, getTrackCellExits } from './trackCellExits.js';

const FINISH = TYPE_NAMES[ 3 ];

/** @typedef {[number, number, string, number]} GridCell */
/** @typedef {{ gx: number, gz: number, orient: number }} TrackCheckpoint */
/** @typedef {{ gx: number, gz: number }} GridPos */

/**
 * Godot orient for a unit grid step (toward next cell on the loop).
 * @param {number} dx
 * @param {number} dz
 * @returns {number | null}
 */
export function orientFromDelta( dx, dz ) {
	if ( dx === 0 && dz === 1 ) return 0;
	if ( dx === 0 && dz === - 1 ) return 10;
	if ( dx === 1 && dz === 0 ) return 16;
	if ( dx === - 1 && dz === 0 ) return 22;
	return null;
}

/**
 * Unit step in finish / gate forward direction.
 * @param {number} orient
 * @returns {[number, number]}
 */
export function deltaFromOrient( orient ) {
	const deg = ORIENT_DEG[ orient ] ?? 0;
	const angle = ( deg * Math.PI ) / 180;
	const fx = Math.sin( angle );
	const fz = Math.cos( angle );
	if ( Math.abs( fx ) >= Math.abs( fz ) ) {
		return [ fx >= 0 ? 1 : - 1, 0 ];
	}
	return [ 0, fz >= 0 ? 1 : - 1 ];
}

/**
 * Walk the track loop starting at finish, first step along finish forward.
 * Follows piece exits (not raw adjacency) so nested/adjacent loops cannot shortcut.
 * Returns ordered cell positions including finish at index 0; does not repeat finish at end.
 * @param {GridCell[]} cells
 * @returns {{ path: GridPos[], closed: boolean }}
 */
export function walkTrackLoop( cells ) {
	if ( ! Array.isArray( cells ) || cells.length === 0 ) {
		return { path: [], closed: false };
	}

	/** @type {Map<string, GridCell>} */
	const byKey = new Map();
	/** @type {GridCell | null} */
	let finish = null;
	for ( const cell of cells ) {
		const key = cell[ 0 ] + ',' + cell[ 1 ];
		byKey.set( key, cell );
		if ( cell[ 2 ] === FINISH ) finish = cell;
	}
	if ( ! finish ) return { path: [], closed: false };

	const start = { gx: finish[ 0 ], gz: finish[ 1 ] };
	const [ fdx, fdz ] = deltaFromOrient( finish[ 3 ] );
	const finishExits = getTrackCellExits( finish );
	const startDir = TRACK_EXIT_DIRECTIONS.find( ( d ) => d.dx === fdx && d.dz === fdz );
	if ( ! startDir || ! ( finishExits & startDir.bit ) ) {
		return { path: [ start ], closed: false };
	}

	const first = byKey.get( ( start.gx + fdx ) + ',' + ( start.gz + fdz ) );
	if ( ! first || ! ( getTrackCellExits( first ) & startDir.opposite ) ) {
		return { path: [ start ], closed: false };
	}

	/** @type {GridPos[]} */
	const path = [ start ];
	let prev = finish;
	let cur = first;
	const maxSteps = byKey.size + 2;

	for ( let i = 0; i < maxSteps; i ++ ) {
		if ( cur[ 0 ] === start.gx && cur[ 1 ] === start.gz ) {
			return { path, closed: path.length === byKey.size };
		}
		path.push( { gx: cur[ 0 ], gz: cur[ 1 ] } );

		const exits = getTrackCellExits( cur );
		/** @type {GridCell[]} */
		const candidates = [];
		for ( const direction of TRACK_EXIT_DIRECTIONS ) {
			if ( ! ( exits & direction.bit ) ) continue;
			const next = byKey.get( ( cur[ 0 ] + direction.dx ) + ',' + ( cur[ 1 ] + direction.dz ) );
			if ( ! next || next === prev ) continue;
			if ( getTrackCellExits( next ) & direction.opposite ) candidates.push( next );
		}
		if ( candidates.length !== 1 ) break;
		prev = cur;
		cur = candidates[ 0 ];
	}

	return { path, closed: false };
}

/**
 * Override checkpoint orients using travel direction along the loop from finish.
 * Cells not on the walked path keep their stored orient.
 * @param {GridCell[]} cells
 * @param {TrackCheckpoint[]} checkpoints
 * @returns {TrackCheckpoint[]}
 */
export function resolveCheckpointOrients( cells, checkpoints ) {
	if ( ! Array.isArray( checkpoints ) || checkpoints.length === 0 ) return [];

	const { path, closed } = walkTrackLoop( cells );
	/** @type {Map<string, number>} */
	const forwardByCell = new Map();
	const last = path.length - 1;
	for ( let i = 0; i < path.length; i ++ ) {
		const cur = path[ i ];
		let next = null;
		if ( i < last ) next = path[ i + 1 ];
		else if ( closed ) next = path[ 0 ];
		if ( ! next ) continue;
		const orient = orientFromDelta( next.gx - cur.gx, next.gz - cur.gz );
		if ( orient !== null ) {
			forwardByCell.set( cur.gx + ',' + cur.gz, orient );
		}
	}

	return checkpoints.map( ( cp ) => {
		const resolved = forwardByCell.get( cp.gx + ',' + cp.gz );
		return {
			gx: cp.gx,
			gz: cp.gz,
			orient: resolved !== undefined ? resolved : cp.orient,
		};
	} );
}
