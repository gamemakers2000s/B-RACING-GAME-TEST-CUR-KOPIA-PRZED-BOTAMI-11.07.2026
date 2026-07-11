import { describe, expect, it } from 'vitest';
import { SeededRandom } from '../../js/core/SeededRandom.js';

describe( 'SeededRandom', () => {
	it( 'produces identical sequence for the same seed', () => {
		const a = new SeededRandom( 123 );
		const b = new SeededRandom( 123 );
		const seqA = Array.from( { length: 5 }, () => a.next() );
		const seqB = Array.from( { length: 5 }, () => b.next() );
		expect( seqB ).toEqual( seqA );
	} );

	it( 'produces different sequences for different seeds', () => {
		const a = new SeededRandom( 1 );
		const b = new SeededRandom( 2 );
		expect( a.next() ).not.toBe( b.next() );
	} );

	it( 'nextRange stays within bounds', () => {
		const rng = new SeededRandom( 99 );
		for ( let i = 0; i < 20; i ++ ) {
			const v = rng.nextRange( 2, 5 );
			expect( v ).toBeGreaterThanOrEqual( 2 );
			expect( v ).toBeLessThan( 5 );
		}
	} );

	it( 'reset restores the original sequence', () => {
		const rng = new SeededRandom( 7 );
		const first = rng.next();
		rng.next();
		rng.reset( 7 );
		expect( rng.next() ).toBe( first );
	} );
} );
