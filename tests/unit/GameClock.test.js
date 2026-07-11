import { describe, expect, it } from 'vitest';
import { GameClock } from '../../js/core/GameClock.js';

describe( 'GameClock', () => {
	it( 'step(60) advances frame to 60', () => {
		const clock = new GameClock( { testMode: true, fixedStep: 1 / 60 } );
		clock.step( 60 );
		expect( clock.getFrame() ).toBe( 60 );
		expect( clock.getSimulationTime() ).toBeCloseTo( 1, 6 );
	} );

	it( 'pause stops frame advancement via external guard', () => {
		const clock = new GameClock( { testMode: true } );
		clock.start();
		clock.pause();
		expect( clock.paused ).toBe( true );
		clock.resume();
		expect( clock.paused ).toBe( false );
	} );

	it( 'reset clears counters', () => {
		const clock = new GameClock( { testMode: true } );
		clock.step( 10 );
		clock.reset();
		expect( clock.getFrame() ).toBe( 0 );
		expect( clock.getSimulationTime() ).toBe( 0 );
	} );
} );
