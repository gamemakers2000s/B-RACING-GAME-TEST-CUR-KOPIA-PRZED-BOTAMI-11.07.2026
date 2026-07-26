import { TYPE_NAMES } from '../Track.js';
import { deltaFromOrient, orientFromDelta } from './resolveCheckpointOrients.js';
import {
	TRACK_EXIT_DIRECTIONS,
	getTrackCellExits,
} from './trackCellExits.js';

export const TRACK_LAYOUTS = Object.freeze( {
	CIRCUIT: 'circuit',
	POINT_TO_POINT: 'point-to-point',
} );

export const MAX_TRACK_CELLS = 2048;
export const MIN_TRACK_COORDINATE = - 128;
export const MAX_TRACK_COORDINATE = 127;

const ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;
const SUPPORTED_TYPES = new Set( TYPE_NAMES );
const SUPPORTED_ORIENTS = new Set( [ 0, 10, 16, 22 ] );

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

/**
 * @typedef {{
 *   code: string,
 *   message: string,
 *   cell?: { gx: number, gz: number },
 *   cells?: Array<{ gx: number, gz: number }>,
 *   checkpointIndex?: number,
 * }} TrackDiagnostic
 */

/**
 * @param {unknown} value
 * @param {'circuit' | 'point-to-point'} [fallback]
 * @returns {'circuit' | 'point-to-point'}
 */
export function normalizeTrackLayout( value, fallback = TRACK_LAYOUTS.CIRCUIT ) {
	return value === TRACK_LAYOUTS.POINT_TO_POINT
		? TRACK_LAYOUTS.POINT_TO_POINT
		: value === TRACK_LAYOUTS.CIRCUIT
			? TRACK_LAYOUTS.CIRCUIT
			: fallback;
}

/**
 * @param {string} id
 * @returns {boolean}
 */
export function isValidTrackId( id ) {
	return id === '__draft__' || ID_RE.test( id );
}

function cellKey( gx, gz ) {
	return `${ gx },${ gz }`;
}

function cellPosition( cell ) {
	return { gx: cell[ 0 ], gz: cell[ 1 ] };
}

/**
 * @param {number} mask
 */
function bitCount( mask ) {
	let count = 0;
	for ( const direction of TRACK_EXIT_DIRECTIONS ) {
		if ( mask & direction.bit ) count ++;
	}
	return count;
}

/**
 * Parse and normalize the JSON shape without requiring valid topology.
 * Structural errors keep `map` null; a structurally valid open/broken map is
 * returned so the editor can load and repair it.
 *
 * @param {unknown} raw
 * @returns {{ map: TrackMap | null, errors: TrackDiagnostic[] }}
 */
export function parseTrackMapStructure( raw ) {
	/** @type {TrackDiagnostic[]} */
	const errors = [];
	if ( ! raw || typeof raw !== 'object' || Array.isArray( raw ) ) {
		return {
			map: null,
			errors: [ { code: 'INVALID_TRACK', message: 'Track data must be an object.' } ],
		};
	}

	const data = /** @type {Record<string, unknown>} */ ( raw );
	if ( typeof data.id !== 'string' || ! isValidTrackId( data.id ) ) {
		errors.push( { code: 'INVALID_ID', message: 'Track id is invalid.' } );
	}
	if ( typeof data.name !== 'string' || ! data.name.trim() ) {
		errors.push( { code: 'INVALID_NAME', message: 'Track name is required.' } );
	}

	/** @type {'circuit' | 'point-to-point'} */
	let layout = TRACK_LAYOUTS.CIRCUIT;
	if ( data.layout !== undefined ) {
		if ( data.layout !== TRACK_LAYOUTS.CIRCUIT && data.layout !== TRACK_LAYOUTS.POINT_TO_POINT ) {
			errors.push( {
				code: 'INVALID_LAYOUT',
				message: 'Track layout must be "circuit" or "point-to-point".',
			} );
		} else {
			layout = data.layout;
		}
	}

	if ( ! Array.isArray( data.cells ) || data.cells.length === 0 ) {
		errors.push( { code: 'EMPTY_TRACK', message: 'Track has no drivable cells.' } );
	} else if ( data.cells.length > MAX_TRACK_CELLS ) {
		errors.push( {
			code: 'TRACK_TOO_LARGE',
			message: `Track exceeds the ${ MAX_TRACK_CELLS } cell limit.`,
		} );
	}

	/** @type {GridCell[]} */
	const cells = [];
	if ( Array.isArray( data.cells ) ) {
		for ( let index = 0; index < data.cells.length; index ++ ) {
			const entry = data.cells[ index ];
			if ( ! Array.isArray( entry ) || entry.length < 4 ) {
				errors.push( {
					code: 'INVALID_CELL',
					message: `Track cell ${ index + 1 } is malformed.`,
				} );
				continue;
			}

			const gx = Number( entry[ 0 ] );
			const gz = Number( entry[ 1 ] );
			const type = entry[ 2 ];
			const orient = Number( entry[ 3 ] );
			const location = Number.isInteger( gx ) && Number.isInteger( gz ) ? { gx, gz } : undefined;

			if ( ! Number.isInteger( gx ) || ! Number.isInteger( gz ) ) {
				errors.push( {
					code: 'INVALID_COORDINATE',
					message: `Track cell ${ index + 1 } coordinates must be integers.`,
				} );
				continue;
			}
			if (
				gx < MIN_TRACK_COORDINATE
				|| gx > MAX_TRACK_COORDINATE
				|| gz < MIN_TRACK_COORDINATE
				|| gz > MAX_TRACK_COORDINATE
			) {
				errors.push( {
					code: 'COORDINATE_OUT_OF_RANGE',
					message: `Track cell at ${ cellKey( gx, gz ) } is outside the supported coordinate range.`,
					cell: location,
				} );
			}
			if ( typeof type !== 'string' || ! SUPPORTED_TYPES.has( type ) ) {
				errors.push( {
					code: 'UNSUPPORTED_PIECE',
					message: `Unsupported track piece "${ String( type ) }".`,
					cell: location,
				} );
			}
			if ( ! SUPPORTED_ORIENTS.has( orient ) ) {
				errors.push( {
					code: 'INVALID_ORIENTATION',
					message: `Invalid orientation ${ orient } at ${ cellKey( gx, gz ) }.`,
					cell: location,
				} );
			}
			cells.push( [ gx, gz, String( type ), orient ] );
		}
	}

	/** @type {TrackCheckpoint[]} */
	const checkpoints = [];
	if ( data.checkpoints !== undefined && ! Array.isArray( data.checkpoints ) ) {
		errors.push( { code: 'INVALID_CHECKPOINTS', message: 'Track checkpoints must be an array.' } );
	} else if ( Array.isArray( data.checkpoints ) ) {
		for ( let index = 0; index < data.checkpoints.length; index ++ ) {
			const checkpoint = data.checkpoints[ index ];
			if ( ! checkpoint || typeof checkpoint !== 'object' || Array.isArray( checkpoint ) ) {
				errors.push( {
					code: 'INVALID_CHECKPOINT',
					message: `Checkpoint ${ index + 1 } is malformed.`,
					checkpointIndex: index,
				} );
				continue;
			}
			const row = /** @type {Record<string, unknown>} */ ( checkpoint );
			const gx = Number( row.gx );
			const gz = Number( row.gz );
			const orient = Number( row.orient );
			const location = Number.isInteger( gx ) && Number.isInteger( gz ) ? { gx, gz } : undefined;
			if ( ! Number.isInteger( gx ) || ! Number.isInteger( gz ) ) {
				errors.push( {
					code: 'INVALID_CHECKPOINT',
					message: `Checkpoint ${ index + 1 } coordinates must be integers.`,
					checkpointIndex: index,
				} );
				continue;
			}
			if (
				gx < MIN_TRACK_COORDINATE
				|| gx > MAX_TRACK_COORDINATE
				|| gz < MIN_TRACK_COORDINATE
				|| gz > MAX_TRACK_COORDINATE
			) {
				errors.push( {
					code: 'CHECKPOINT_OUT_OF_RANGE',
					message: `Checkpoint at ${ cellKey( gx, gz ) } is outside the supported coordinate range.`,
					cell: location,
					checkpointIndex: index,
				} );
			}
			if ( ! SUPPORTED_ORIENTS.has( orient ) ) {
				errors.push( {
					code: 'INVALID_CHECKPOINT_ORIENTATION',
					message: `Checkpoint at ${ cellKey( gx, gz ) } has an invalid orientation.`,
					cell: location,
					checkpointIndex: index,
				} );
			}
			checkpoints.push( { gx, gz, orient } );
		}
	}

	if ( errors.length > 0 ) return { map: null, errors };

	return {
		map: {
			id: /** @type {string} */ ( data.id ),
			name: /** @type {string} */ ( data.name ).trim(),
			layout,
			cells,
			checkpoints,
		},
		errors,
	};
}

function connectedNeighbors( cell, byKey ) {
	const [ gx, gz ] = cell;
	const exits = getTrackCellExits( cell );
	const neighbors = [];
	for ( const direction of TRACK_EXIT_DIRECTIONS ) {
		if ( ! ( exits & direction.bit ) ) continue;
		const neighbor = byKey.get( cellKey( gx + direction.dx, gz + direction.dz ) );
		if ( neighbor && ( getTrackCellExits( neighbor ) & direction.opposite ) ) {
			neighbors.push( { cell: neighbor, direction } );
		}
	}
	return neighbors;
}

function walkOpenPath( start, finish, byKey ) {
	const path = [ start ];
	const visited = new Set( [ cellKey( start[ 0 ], start[ 1 ] ) ] );
	let previous = null;
	let current = start;

	for ( let step = 0; step <= byKey.size; step ++ ) {
		if ( current === finish ) {
			return { path, reachedFinish: true, revisited: false };
		}
		const candidates = connectedNeighbors( current, byKey )
			.map( ( row ) => row.cell )
			.filter( ( candidate ) => candidate !== previous );
		if ( candidates.length !== 1 ) {
			return { path, reachedFinish: false, revisited: false };
		}
		const next = candidates[ 0 ];
		const key = cellKey( next[ 0 ], next[ 1 ] );
		if ( visited.has( key ) ) {
			return { path, reachedFinish: false, revisited: true };
		}
		visited.add( key );
		path.push( next );
		previous = current;
		current = next;
	}

	return { path, reachedFinish: false, revisited: false };
}

function walkCircuit( finish, byKey ) {
	const [ startDx, startDz ] = deltaFromOrient( finish[ 3 ] );
	const startDirection = TRACK_EXIT_DIRECTIONS.find( ( direction ) => (
		direction.dx === startDx && direction.dz === startDz
	) );
	const first = startDirection
		? byKey.get( cellKey( finish[ 0 ] + startDx, finish[ 1 ] + startDz ) )
		: null;
	if (
		! startDirection
		|| ! ( getTrackCellExits( finish ) & startDirection.bit )
		|| ! first
		|| ! ( getTrackCellExits( first ) & startDirection.opposite )
	) {
		return { path: [ finish ], closed: false, directionValid: false, revisited: false };
	}

	const path = [ finish ];
	const visited = new Set( [ cellKey( finish[ 0 ], finish[ 1 ] ) ] );
	let previous = finish;
	let current = first;

	for ( let step = 0; step <= byKey.size; step ++ ) {
		if ( current === finish ) {
			return {
				path,
				closed: path.length === byKey.size,
				directionValid: true,
				revisited: false,
			};
		}
		const key = cellKey( current[ 0 ], current[ 1 ] );
		if ( visited.has( key ) ) {
			return { path, closed: false, directionValid: true, revisited: true };
		}
		visited.add( key );
		path.push( current );
		const candidates = connectedNeighbors( current, byKey )
			.map( ( row ) => row.cell )
			.filter( ( candidate ) => candidate !== previous );
		if ( candidates.length !== 1 ) {
			return { path, closed: false, directionValid: true, revisited: false };
		}
		previous = current;
		current = candidates[ 0 ];
	}

	return { path, closed: false, directionValid: true, revisited: false };
}

/**
 * @param {GridCell[]} cells
 * @param {TrackCheckpoint[]} [checkpoints]
 * @param {{ layout?: 'circuit' | 'point-to-point' }} [options]
 */
export function validateTrackTopology( cells, checkpoints = [], options = {} ) {
	const layout = normalizeTrackLayout( options.layout );
	/** @type {TrackDiagnostic[]} */
	const errors = [];
	if ( ! Array.isArray( cells ) || cells.length === 0 ) {
		return {
			valid: false,
			layout,
			closed: false,
			path: [],
			start: null,
			finish: null,
			errors: [ { code: 'EMPTY_TRACK', message: 'Track has no drivable cells.' } ],
		};
	}

	/** @type {Map<string, GridCell>} */
	const byKey = new Map();
	/** @type {GridCell[]} */
	const finishCells = [];
	for ( const cell of cells ) {
		if ( ! Array.isArray( cell ) || cell.length < 4 ) {
			errors.push( { code: 'INVALID_CELL', message: 'Track contains a malformed cell.' } );
			continue;
		}
		const [ gx, gz, type, orient ] = cell;
		const location = { gx, gz };
		if ( ! Number.isInteger( gx ) || ! Number.isInteger( gz ) ) {
			errors.push( { code: 'INVALID_COORDINATE', message: 'Track cell coordinates must be integers.' } );
			continue;
		}
		if ( ! SUPPORTED_TYPES.has( type ) ) {
			errors.push( {
				code: 'UNSUPPORTED_PIECE',
				message: `Unsupported track piece "${ type }".`,
				cell: location,
			} );
		}
		if ( ! SUPPORTED_ORIENTS.has( orient ) ) {
			errors.push( {
				code: 'INVALID_ORIENTATION',
				message: `Invalid orientation ${ orient }.`,
				cell: location,
			} );
		}
		const key = cellKey( gx, gz );
		if ( byKey.has( key ) ) {
			errors.push( {
				code: 'DUPLICATE_CELL',
				message: `Duplicate cell at ${ key }.`,
				cell: location,
			} );
		} else {
			byKey.set( key, cell );
		}
		if ( type === 'track-finish' ) finishCells.push( cell );
	}

	if ( finishCells.length === 0 ) {
		errors.push( { code: 'MISSING_FINISH', message: 'Track needs exactly one finish piece.' } );
	} else if ( finishCells.length > 1 ) {
		errors.push( {
			code: 'MULTIPLE_FINISH',
			message: 'Track contains more than one finish piece.',
			cells: finishCells.map( cellPosition ),
		} );
	}

	const checkpointKeys = new Set();
	for ( let index = 0; index < checkpoints.length; index ++ ) {
		const checkpoint = checkpoints[ index ];
		const key = cellKey( checkpoint.gx, checkpoint.gz );
		const location = { gx: checkpoint.gx, gz: checkpoint.gz };
		if ( checkpointKeys.has( key ) ) {
			errors.push( {
				code: 'DUPLICATE_CHECKPOINT',
				message: `Checkpoint at ${ key } is duplicated.`,
				cell: location,
				checkpointIndex: index,
			} );
		}
		checkpointKeys.add( key );
		if ( ! byKey.has( key ) ) {
			errors.push( {
				code: 'CHECKPOINT_OFF_TRACK',
				message: `Checkpoint at ${ key } is not on a track cell.`,
				cell: location,
				checkpointIndex: index,
			} );
		}
	}

	const connectionCount = new Map();
	for ( const cell of byKey.values() ) {
		const exits = getTrackCellExits( cell );
		const location = cellPosition( cell );
		if ( bitCount( exits ) !== 2 ) {
			errors.push( {
				code: 'INVALID_EXITS',
				message: `Track piece at ${ cellKey( cell[ 0 ], cell[ 1 ] ) } does not have two valid exits.`,
				cell: location,
			} );
		}
		connectionCount.set( cellKey( cell[ 0 ], cell[ 1 ] ), connectedNeighbors( cell, byKey ).length );
	}

	/** @type {GridCell[]} */
	const endpoints = [];
	if ( layout === TRACK_LAYOUTS.CIRCUIT ) {
		for ( const cell of byKey.values() ) {
			const count = connectionCount.get( cellKey( cell[ 0 ], cell[ 1 ] ) ) ?? 0;
			if ( count !== 2 ) {
				errors.push( {
					code: 'BROKEN_CONNECTION',
					message: `Open connector at ${ cellKey( cell[ 0 ], cell[ 1 ] ) }.`,
					cell: cellPosition( cell ),
				} );
			}
		}
	} else {
		for ( const cell of byKey.values() ) {
			const count = connectionCount.get( cellKey( cell[ 0 ], cell[ 1 ] ) ) ?? 0;
			if ( count === 1 ) {
				endpoints.push( cell );
			} else if ( count !== 2 ) {
				errors.push( {
					code: 'BROKEN_CONNECTION',
					message: `Point-to-point cell at ${ cellKey( cell[ 0 ], cell[ 1 ] ) } has ${ count } connected exits.`,
					cell: cellPosition( cell ),
				} );
			}
		}
		if ( endpoints.length !== 2 ) {
			errors.push( {
				code: 'INVALID_ENDPOINT_COUNT',
				message: `Point-to-point track needs exactly two endpoints; found ${ endpoints.length }.`,
				cells: endpoints.map( cellPosition ),
			} );
		}
	}

	/** @type {GridCell[]} */
	let path = [];
	/** @type {{ gx: number, gz: number, orient: number } | null} */
	let start = null;
	/** @type {{ gx: number, gz: number, orient: number } | null} */
	let finish = null;
	let closed = false;

	if ( finishCells.length === 1 ) {
		const finishCell = finishCells[ 0 ];
		finish = { gx: finishCell[ 0 ], gz: finishCell[ 1 ], orient: finishCell[ 3 ] };
		if ( layout === TRACK_LAYOUTS.CIRCUIT ) {
			const walk = walkCircuit( finishCell, byKey );
			path = walk.path;
			closed = walk.closed;
			start = { ...finish };
			if ( ! walk.directionValid ) {
				errors.push( {
					code: 'FINISH_DIRECTION_DISCONNECTED',
					message: 'Finish direction does not point to a connected track exit.',
					cell: cellPosition( finishCell ),
				} );
			} else if ( walk.revisited ) {
				errors.push( {
					code: 'SELF_INTERSECTION',
					message: 'Track revisits a cell before returning to the finish.',
				} );
			} else if ( ! walk.closed && path.length !== byKey.size ) {
				errors.push( {
					code: 'DISCONNECTED_CELLS',
					message: `Closed loop uses ${ path.length } of ${ byKey.size } cells.`,
				} );
			} else if ( ! walk.closed ) {
				errors.push( { code: 'OPEN_LOOP', message: 'Track does not return to the finish.' } );
			}
		} else if ( endpoints.length === 2 ) {
			if ( ! endpoints.includes( finishCell ) ) {
				errors.push( {
					code: 'FINISH_NOT_ENDPOINT',
					message: 'Point-to-point finish must be one of the two endpoints.',
					cell: cellPosition( finishCell ),
				} );
			} else {
				const startCell = endpoints[ 0 ] === finishCell ? endpoints[ 1 ] : endpoints[ 0 ];
				const [ finishDx, finishDz ] = deltaFromOrient( finishCell[ 3 ] );
				const finishDirection = TRACK_EXIT_DIRECTIONS.find( ( direction ) => (
					direction.dx === finishDx && direction.dz === finishDz
				) );
				const finishForwardNeighbor = finishDirection
					? byKey.get( cellKey( finishCell[ 0 ] + finishDx, finishCell[ 1 ] + finishDz ) )
					: null;
				const forwardConnected = Boolean(
					finishDirection
					&& finishForwardNeighbor
					&& ( getTrackCellExits( finishForwardNeighbor ) & finishDirection.opposite ),
				);
				if (
					! finishDirection
					|| ! ( getTrackCellExits( finishCell ) & finishDirection.bit )
					|| forwardConnected
				) {
					errors.push( {
						code: 'FINISH_DIRECTION_INVALID',
						message: 'Point-to-point finish must face out through its open exit.',
						cell: cellPosition( finishCell ),
					} );
				}

				const walk = walkOpenPath( startCell, finishCell, byKey );
				path = walk.path;
				if ( walk.revisited ) {
					errors.push( {
						code: 'SELF_INTERSECTION',
						message: 'Point-to-point path revisits a cell.',
					} );
				} else if ( ! walk.reachedFinish || path.length !== byKey.size ) {
					errors.push( {
						code: 'DISCONNECTED_CELLS',
						message: `Point-to-point path uses ${ path.length } of ${ byKey.size } cells.`,
					} );
				}
				if ( path.length > 1 ) {
					const next = path[ 1 ];
					const orient = orientFromDelta( next[ 0 ] - startCell[ 0 ], next[ 1 ] - startCell[ 1 ] );
					start = {
						gx: startCell[ 0 ],
						gz: startCell[ 1 ],
						orient: orient ?? startCell[ 3 ],
					};
				}
			}
		}
	}

	if ( path.length > 0 ) {
		const pathIndex = new Map( path.map( ( cell, index ) => [
			cellKey( cell[ 0 ], cell[ 1 ] ),
			index,
		] ) );
		const endpointKeys = new Set();
		if ( layout === TRACK_LAYOUTS.CIRCUIT && finish ) {
			endpointKeys.add( cellKey( finish.gx, finish.gz ) );
		} else {
			if ( start ) endpointKeys.add( cellKey( start.gx, start.gz ) );
			if ( finish ) endpointKeys.add( cellKey( finish.gx, finish.gz ) );
		}

		let previousIndex = - 1;
		for ( let index = 0; index < checkpoints.length; index ++ ) {
			const checkpoint = checkpoints[ index ];
			const key = cellKey( checkpoint.gx, checkpoint.gz );
			const position = pathIndex.get( key );
			if ( position === undefined ) continue;
			if ( endpointKeys.has( key ) ) {
				errors.push( {
					code: 'CHECKPOINT_AT_ENDPOINT',
					message: `Checkpoint at ${ key } cannot be placed on a start or finish endpoint.`,
					cell: { gx: checkpoint.gx, gz: checkpoint.gz },
					checkpointIndex: index,
				} );
			}
			if ( position <= previousIndex ) {
				errors.push( {
					code: 'CHECKPOINT_OUT_OF_ORDER',
					message: `Checkpoint at ${ key } is out of travel order.`,
					cell: { gx: checkpoint.gx, gz: checkpoint.gz },
					checkpointIndex: index,
				} );
			}
			previousIndex = position;
		}
	}

	return {
		valid: errors.length === 0,
		layout,
		closed,
		path,
		start,
		finish,
		errors,
	};
}

/**
 * @param {unknown} raw
 */
export function validateTrackMap( raw ) {
	const parsed = parseTrackMapStructure( raw );
	if ( ! parsed.map ) {
		return {
			valid: false,
			map: null,
			layout: TRACK_LAYOUTS.CIRCUIT,
			closed: false,
			path: [],
			start: null,
			finish: null,
			errors: parsed.errors,
		};
	}
	const topology = validateTrackTopology(
		parsed.map.cells,
		parsed.map.checkpoints,
		{ layout: parsed.map.layout },
	);
	return {
		...topology,
		map: parsed.map,
	};
}
