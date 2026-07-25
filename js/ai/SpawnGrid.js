const LONGITUDINAL_GAP = 2.6;
const LATERAL_GAP = 1.2;
const MIN_SPAWN_DISTANCE = 1.05;

/**
 * @param {import('./track/TrackNavigationModel.js').TrackNavigationModel} track
 * @param {number} fieldSize
 * @param {{position:[number,number,number],angle:number}} anchorSpawn
 */
export function createSpawnSlots( track, fieldSize, anchorSpawn ) {
	const count = Math.max( 1, Number( fieldSize ) | 0 );
	const slots = [ {
		position: [ ...anchorSpawn.position ],
		angle: anchorSpawn.angle,
	} ];
	for ( let index = 1; index < count; index ++ ) {
		const row = Math.floor( ( index - 1 ) / 2 ) + 1;
		const side = ( index - 1 ) % 2 === 0 ? - 1 : 1;
		const longitudinal = track.closed
			? track.length - row * LONGITUDINAL_GAP
			: - row * LONGITUDINAL_GAP;
		const sample = track.sampleAtS(
			longitudinal,
			side * LATERAL_GAP,
			track.closed ? undefined : { extrapolate: true },
		);
		slots.push( {
			position: [ sample.position.x, 0.5, sample.position.z ],
			angle: Math.atan2( sample.tangent.x, sample.tangent.z ),
		} );
	}
	return slots;
}

/**
 * @param {Array<{position:number[],angle:number}>} slots
 * @param {readonly number[]} gridOrder
 */
export function assignSpawnGrid( slots, gridOrder ) {
	if ( ! Array.isArray( slots ) || ! Array.isArray( gridOrder ) || slots.length !== gridOrder.length ) {
		throw new Error( 'Spawn slots and grid order must have the same size.' );
	}
	const ids = gridOrder.map( Number );
	if ( ids.some( ( id ) => ! Number.isInteger( id ) ) || new Set( ids ).size !== ids.length ) {
		throw new Error( 'Spawn grid order must contain unique integer IDs.' );
	}
	return slots.map( ( slot, index ) => ( {
		id: ids[ index ],
		position: [ ...slot.position ],
		angle: slot.angle,
	} ) );
}

/** Compatibility wrapper for standard Race: player first, bots by stable ID. */
export function createSpawnGrid( track, opponentCount, playerSpawn ) {
	const gridOrder = [ 0, ...Array.from( { length: opponentCount }, ( _, index ) => 1001 + index ) ];
	return assignSpawnGrid( createSpawnSlots( track, opponentCount + 1, playerSpawn ), gridOrder );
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
