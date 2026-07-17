import { ORIENT_DEG, TYPE_NAMES } from '../Track.js';

const FINISH = TYPE_NAMES[ 3 ];

/** @typedef {[number, number, string, number]} GridCell */
/** @typedef {{ gx: number, gz: number, orient: number }} TrackCheckpoint */
/** @typedef {{ gx: number, gz: number }} GridPos */

const NEIGHBORS = [
	[ 0, 1 ],
	[ 0, - 1 ],
	[ 1, 0 ],
	[ - 1, 0 ],
];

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
	const firstKey = ( start.gx + fdx ) + ',' + ( start.gz + fdz );
	if ( ! byKey.has( firstKey ) ) return { path: [ start ], closed: false };

	/** @type {GridPos[]} */
	const path = [ start ];
	let prev = start;
	let cur = { gx: start.gx + fdx, gz: start.gz + fdz };
	const maxSteps = byKey.size + 2;

	for ( let i = 0; i < maxSteps; i ++ ) {
		if ( cur.gx === start.gx && cur.gz === start.gz ) {
			return { path, closed: true };
		}
		path.push( cur );

		/** @type {GridPos | null} */
		let next = null;
		for ( const [ dx, dz ] of NEIGHBORS ) {
			const nx = cur.gx + dx;
			const nz = cur.gz + dz;
			if ( nx === prev.gx && nz === prev.gz ) continue;
			if ( ! byKey.has( nx + ',' + nz ) ) continue;
			next = { gx: nx, gz: nz };
			break;
		}
		if ( ! next ) break;
		prev = cur;
		cur = next;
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
