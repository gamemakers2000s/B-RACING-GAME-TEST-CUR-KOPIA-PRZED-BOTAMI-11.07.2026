export const EXIT_NORTH = 8;
export const EXIT_SOUTH = 4;
export const EXIT_EAST = 2;
export const EXIT_WEST = 1;

/** @type {ReadonlyArray<{ dx: number, dz: number, bit: number, opposite: number }>} */
export const TRACK_EXIT_DIRECTIONS = Object.freeze( [
	{ dx: 0, dz: - 1, bit: EXIT_NORTH, opposite: EXIT_SOUTH },
	{ dx: 1, dz: 0, bit: EXIT_EAST, opposite: EXIT_WEST },
	{ dx: 0, dz: 1, bit: EXIT_SOUTH, opposite: EXIT_NORTH },
	{ dx: - 1, dz: 0, bit: EXIT_WEST, opposite: EXIT_EAST },
] );

/**
 * @param {[number, number, string, number] | { type: string, orient: number }} cell
 * @returns {number}
 */
export function getTrackCellExits( cell ) {
	const type = Array.isArray( cell ) ? cell[ 2 ] : cell.type;
	const orient = Array.isArray( cell ) ? cell[ 3 ] : cell.orient;
	if ( type === 'track-corner' ) {
		if ( orient === 0 ) return EXIT_SOUTH | EXIT_WEST;
		if ( orient === 16 ) return EXIT_SOUTH | EXIT_EAST;
		if ( orient === 10 ) return EXIT_NORTH | EXIT_EAST;
		if ( orient === 22 ) return EXIT_NORTH | EXIT_WEST;
		return 0;
	}
	if ( type === 'track-straight' || type === 'track-finish' || type === 'track-bump' ) {
		return orient === 0 || orient === 10
			? EXIT_NORTH | EXIT_SOUTH
			: EXIT_EAST | EXIT_WEST;
	}
	return 0;
}
