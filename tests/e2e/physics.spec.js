import { test, expect } from '../helpers/test.js';
import { GamePage } from '../helpers/GamePage.js';

test.describe( 'physics', () => {
	test( 'wall collision keeps state finite', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await game.focusCanvas();

		const before = await game.getPhysicsInfo();

		await page.keyboard.down( 'ArrowUp' );
		await game.step( 180 );
		await page.keyboard.down( 'ArrowLeft' );
		await game.step( 120 );
		await page.keyboard.up( 'ArrowUp' );
		await page.keyboard.up( 'ArrowLeft' );
		await game.step( 30 );

		const after = await game.getPhysicsInfo();
		expect( after.vehicleContacts ).toBeGreaterThan( before.vehicleContacts );

		const state = await game.getState();
		for ( const value of [
			...state.vehicle.position,
			...state.vehicle.velocity,
			state.vehicle.speed,
			state.vehicle.heading,
		] ) {
			expect( Number.isFinite( value ) ).toBe( true );
		}

		await game.screenshot( 'collision' );
	} );

	test( 'falling off track can recover via restart', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await game.focusCanvas();

		await page.keyboard.down( 'ArrowUp' );
		await page.keyboard.down( 'ArrowRight' );

		let state = await game.getState();
		for ( let stepped = 0; stepped < 900; stepped += 10 ) {
			await game.step( 10 );
			state = await game.getState();
			if ( state.vehicle.crashed || state.vehicle.position[ 1 ] < - 5 ) {
				break;
			}
		}

		await page.keyboard.up( 'ArrowRight' );
		await page.keyboard.up( 'ArrowUp' );

		if ( ! ( state.vehicle.crashed || state.vehicle.position[ 1 ] < - 5 ) ) {
			test.info().annotations.push( {
				type: 'task',
				description: 'Default track ground prevents natural falls; induceFallForTest after keyboard drive.',
			} );
			await game.induceFallForTest();
			state = await game.getState();
		}

		expect(
			state.vehicle.crashed || state.vehicle.position[ 1 ] < - 5,
		).toBe( true );

		await game.restart();
		await game.resume();

		const reset = await game.getState();
		expect( reset.vehicle.crashed ).toBe( false );
		expect( Number.isFinite( reset.vehicle.position[ 1 ] ) ).toBe( true );
	} );
} );
