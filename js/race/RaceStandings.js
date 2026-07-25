/**
 * @typedef {{
 *   lap?: number,
 *   s?: number,
 *   hasStarted?: boolean,
 *   finishedOrder?: number,
 * }} ProgressLike
 */

/**
 * Race distance along the path (higher = further ahead).
 * Mirrors scripts/benchmark-bot-racing.mjs ranking.
 *
 * @param {ProgressLike | null | undefined} progress
 * @param {number} trackLength
 * @returns {number}
 */
export function raceDistance( progress, trackLength, closed = true ) {
	if ( ! progress || ! Number.isFinite( trackLength ) || trackLength <= 0 ) return 0;
	const s = Number( progress.s ) || 0;
	if ( ! closed ) return Math.max( 0, Math.min( trackLength, s ) );
	const lap = Number( progress.lap ) || 0;
	const preStart = ! progress.hasStarted && s > trackLength * 0.5;
	return lap * trackLength + s - ( preStart ? trackLength : 0 );
}

/**
 * @param {{
 *   id: number,
 *   progress?: ProgressLike | null,
 * }[]} entries
 * @param {number} trackLength
 * @returns {{ id: number, position: number, distance: number, lap: number, s: number }[]}
 */
export function computeStandings( entries, trackLength, options = {} ) {
	const closed = options.closed !== false;
	const ranked = entries.map( ( entry ) => {
		const progress = entry.progress ?? null;
		return {
			id: entry.id,
			distance: raceDistance( progress, trackLength, closed ),
			lap: Number( progress?.lap ) || 0,
			s: Number( progress?.s ) || 0,
			finishedOrder: Number.isFinite( progress?.finishedOrder )
				? Number( progress.finishedOrder )
				: null,
		};
	} );
	ranked.sort( ( a, b ) => {
		if ( a.finishedOrder !== null || b.finishedOrder !== null ) {
			if ( a.finishedOrder === null ) return 1;
			if ( b.finishedOrder === null ) return - 1;
			return a.finishedOrder - b.finishedOrder;
		}
		return b.distance - a.distance || a.id - b.id;
	} );
	return ranked.map( ( row, index ) => ( {
		...row,
		position: index + 1,
	} ) );
}

/**
 * @param {ReturnType<typeof computeStandings>} standings
 * @param {number} vehicleId
 * @returns {number | null}
 */
export function positionForId( standings, vehicleId ) {
	const row = standings.find( ( entry ) => entry.id === vehicleId );
	return row ? row.position : null;
}
