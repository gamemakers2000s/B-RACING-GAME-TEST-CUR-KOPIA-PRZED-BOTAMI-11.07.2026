import { test, expect } from '../helpers/test.js';
import { GamePage } from '../helpers/GamePage.js';

test.describe( 'keyboard input', () => {
	test( 'ArrowUp accelerates and moves the vehicle', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await game.focusCanvas();

		const start = await game.getState();
		const startPos = start.vehicle.position.slice();

		await page.keyboard.down( 'ArrowUp' );
		await game.step( 90 );
		const driving = await game.getState();
		await page.keyboard.up( 'ArrowUp' );
		await game.step( 10 );

		const end = await game.getState();

		expect( driving.vehicle.speed ).toBeGreaterThan( start.vehicle.speed );
		const moved =
			Math.abs( end.vehicle.position[ 0 ] - startPos[ 0 ] ) +
			Math.abs( end.vehicle.position[ 2 ] - startPos[ 2 ] );
		expect( moved ).toBeGreaterThan( 0.5 );

		await game.screenshot( 'driving' );
	} );

	test( 'ArrowLeft changes heading after acceleration', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await game.focusCanvas();

		await page.keyboard.down( 'ArrowUp' );
		await game.step( 60 );
		const beforeTurn = await game.getState();

		await page.keyboard.down( 'ArrowLeft' );
		await game.step( 45 );
		await page.keyboard.up( 'ArrowLeft' );
		await page.keyboard.up( 'ArrowUp' );
		await game.step( 5 );

		const after = await game.getState();
		expect( Math.abs( after.vehicle.heading - beforeTurn.vehicle.heading ) ).toBeGreaterThan( 0.05 );
	} );

	test( 'ArrowRight changes heading after acceleration', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await game.focusCanvas();

		await page.keyboard.down( 'ArrowUp' );
		await game.step( 60 );
		const beforeTurn = await game.getState();

		await page.keyboard.down( 'ArrowRight' );
		await game.step( 45 );
		await page.keyboard.up( 'ArrowRight' );
		await page.keyboard.up( 'ArrowUp' );
		await game.step( 5 );

		const after = await game.getState();
		expect( Math.abs( after.vehicle.heading - beforeTurn.vehicle.heading ) ).toBeGreaterThan( 0.05 );
	} );

	test( 'restart returns vehicle to spawn with near-zero speed', async ( { page } ) => {
		const game = new GamePage( page );
		await game.open();
		await game.focusCanvas();

		const spawn = await game.getState();

		await page.keyboard.down( 'ArrowUp' );
		await game.step( 120 );
		await page.keyboard.up( 'ArrowUp' );

		const moved = await game.getState();
		const distBefore =
			Math.hypot(
				moved.vehicle.position[ 0 ] - spawn.vehicle.position[ 0 ],
				moved.vehicle.position[ 2 ] - spawn.vehicle.position[ 2 ],
			);
		expect( distBefore ).toBeGreaterThan( 1 );

		await game.restart();
		await game.resume();

		const reset = await game.getState();
		expect( reset.vehicle.speed ).toBeLessThan( 0.2 );
		expect(
			Math.hypot(
				reset.vehicle.position[ 0 ] - spawn.vehicle.position[ 0 ],
				reset.vehicle.position[ 2 ] - spawn.vehicle.position[ 2 ],
			),
		).toBeLessThan( 0.5 );
	} );
} );
