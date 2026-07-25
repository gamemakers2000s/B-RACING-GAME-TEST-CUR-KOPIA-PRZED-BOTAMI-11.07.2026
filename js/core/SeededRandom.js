/**
 * Mulberry32 seeded PRNG.
 */
export class SeededRandom {

	constructor( seed = 1 ) {
		this._seed = seed >>> 0;
		this.reset( seed );
	}

	reset( seed = this._seed ) {
		this._seed = seed >>> 0;
		this._state = seed >>> 0;
	}

	getSeed() {
		return this._seed;
	}

	getState() {
		return this._state >>> 0;
	}

	/**
	 * Restore an explicitly recorded PRNG state without changing the seed.
	 * @param {number} state
	 */
	setState( state ) {
		if ( ! Number.isFinite( state ) ) throw new TypeError( 'PRNG state must be finite.' );
		this._state = state >>> 0;
	}

	next() {
		let t = this._state += 0x6D2B79F5;
		t = Math.imul( t ^ ( t >>> 15 ), t | 1 );
		t ^= t + Math.imul( t ^ ( t >>> 7 ), t | 61 );
		return ( ( t ^ ( t >>> 14 ) ) >>> 0 ) / 4294967296;
	}

	nextRange( min, max ) {
		return min + ( max - min ) * this.next();
	}

}
