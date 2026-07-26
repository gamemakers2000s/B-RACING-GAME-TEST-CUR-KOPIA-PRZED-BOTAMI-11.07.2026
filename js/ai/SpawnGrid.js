const LONGITUDINAL_GAP = 2.6;
const LATERAL_GAP = 1.2;
const MIN_SPAWN_DISTANCE = 1.05;

/**
 * @param {import('./track/TrackNavigationModel.js').TrackNavigationModel} track
 * @param {number} opponentCount
 * @param {{position:[number,number,number],angle:number}} playerSpawn
 * @param {{playerLast?:boolean}} [options]
 */
export function createSpawnGrid( track, opponentCount, playerSpawn, options = {} ) {
	const spawns = [ {
		id: 0,
		position: [ ...playerSpawn.position ],
		angle: playerSpawn.angle,
	} ];
	for ( let index = 0; index < opponentCount; index ++ ) {
		const row = Math.floor( index / 2 ) + 1;
		const side = index % 2 === 0 ? - 1 : 1;
		const longitudinal = track.closed
			? track.length - row * LONGITUDINAL_GAP
			: - row * LONGITUDINAL_GAP;
		const sample = track.sampleAtS(
			longitudinal,
			side * LATERAL_GAP,
			track.closed ? undefined : { extrapolate: true },
		);
		spawns.push( {
			id: 1001 + index,
			position: [
				sample.position.x,
				0.5,
				sample.position.z,
			],
			angle: Math.atan2( sample.tangent.x, sample.tangent.z ),
		} );
	}
	if ( options.playerLast && opponentCount > 0 ) {
		const ids = Array.from( { length: opponentCount }, ( _, index ) => 1001 + index );
		ids.push( 0 );
		for ( let index = 0; index < spawns.length; index ++ ) spawns[ index ].id = ids[ index ];
	}
	return spawns;
}

/**
 * @param {Array<{id:number,position:number[]}>} spawns
 */
export function validateSpawnGrid( spawns ) {
	const errors = [];
	for ( let i = 0; i < spawns.length; i ++ ) {
		const a = spawns[ i ];
		if ( ! a.position.every( Number.isFinite ) || ! Number.isInteger( a.id ) ) {
			errors.push( `Invalid spawn for vehicle ${ a.id }.` );
			continue;
		}
		for ( let j = i + 1; j < spawns.length; j ++ ) {
			const b = spawns[ j ];
			const distance = Math.hypot(
				a.position[ 0 ] - b.position[ 0 ],
				a.position[ 2 ] - b.position[ 2 ],
			);
			if ( distance < MIN_SPAWN_DISTANCE ) {
				errors.push( `Spawn overlap between ${ a.id } and ${ b.id }.` );
			}
		}
	}
	return { valid: errors.length === 0, errors };
}
