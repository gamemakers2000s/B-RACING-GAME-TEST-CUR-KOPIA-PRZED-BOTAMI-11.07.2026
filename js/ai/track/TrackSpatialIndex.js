function distanceSquaredXZ( point, position ) {
	const dx = point.position.x - position.x;
	const dz = point.position.z - position.z;
	return dx * dx + dz * dz;
}

function wrapIndex( index, length ) {
	let value = index % length;
	if ( value < 0 ) value += length;
	return value;
}

export class TrackSpatialIndex {

	/**
	 * @param {ReadonlyArray<{index:number,position:{x:number,z:number}}>} points
	 * @param {{ cellSize?: number }} [options]
	 */
	constructor( points, options = {} ) {
		this.points = points;
		this.cellSize = Number.isFinite( options.cellSize ) ? Math.max( 1, options.cellSize ) : 4;
		/** @type {Map<string, number[]>} */
		this.grid = new Map();
		for ( const point of points ) {
			const key = this._key( point.position.x, point.position.z );
			const bucket = this.grid.get( key );
			if ( bucket ) bucket.push( point.index );
			else this.grid.set( key, [ point.index ] );
		}
	}

	_key( x, z ) {
		return `${ Math.floor( x / this.cellSize ) },${ Math.floor( z / this.cellSize ) }`;
	}

	/**
	 * @param {{x:number,z:number}} position
	 * @param {number | null | undefined} cursor
	 * @param {{ fullSearch?: boolean, window?: number }} [options]
	 */
	findNearest( position, cursor, options = {} ) {
		if ( this.points.length === 0 ) return null;
		const localWindow = Math.max( 2, options.window ?? 28 ) | 0;
		let bestIndex = - 1;
		let bestDistance = Infinity;
		if ( ! options.fullSearch && Number.isInteger( cursor ) ) {
			for ( let offset = - localWindow; offset <= localWindow; offset ++ ) {
				const index = wrapIndex( Number( cursor ) + offset, this.points.length );
				const candidateDistance = distanceSquaredXZ( this.points[ index ], position );
				if ( candidateDistance < bestDistance || ( candidateDistance === bestDistance && index < bestIndex ) ) {
					bestDistance = candidateDistance;
					bestIndex = index;
				}
			}
			if ( bestDistance <= this.cellSize * this.cellSize * 4 ) {
				return { index: bestIndex, distanceSquared: bestDistance };
			}
		}

		const gx = Math.floor( position.x / this.cellSize );
		const gz = Math.floor( position.z / this.cellSize );
		for ( let radius = 0; radius <= 4; radius ++ ) {
			let found = false;
			for ( let dz = - radius; dz <= radius; dz ++ ) {
				for ( let dx = - radius; dx <= radius; dx ++ ) {
					if ( radius > 0 && Math.abs( dx ) !== radius && Math.abs( dz ) !== radius ) continue;
					const bucket = this.grid.get( `${ gx + dx },${ gz + dz }` );
					if ( ! bucket ) continue;
					found = true;
					for ( const index of bucket ) {
						const candidateDistance = distanceSquaredXZ( this.points[ index ], position );
						if ( candidateDistance < bestDistance || ( candidateDistance === bestDistance && index < bestIndex ) ) {
							bestDistance = candidateDistance;
							bestIndex = index;
						}
					}
				}
			}
			if ( found && bestIndex >= 0 ) break;
		}

		if ( bestIndex < 0 ) {
			for ( let index = 0; index < this.points.length; index ++ ) {
				const candidateDistance = distanceSquaredXZ( this.points[ index ], position );
				if ( candidateDistance < bestDistance ) {
					bestDistance = candidateDistance;
					bestIndex = index;
				}
			}
		}
		return { index: bestIndex, distanceSquared: bestDistance };
	}

}
