import { test, expect } from '../helpers/test.js';
import { GamePage } from '../helpers/GamePage.js';
import {
	dispatchTouchStart,
	dispatchTouchMove,
	dispatchTouchEnd,
	dispatchTouchCancel,
} from '../helpers/touchCdp.js';

test.describe( 'touch input', () => {

	test( 'steer zone touch gestures drive input without sticky throttle', async ( { page, context } ) => {
		const game = new GamePage( page );
		await game.open( { query: { touch: '1' } } );

		const steerZone = page.locator( '.steer-zone' );
		const hasTouchUi = await steerZone.count() > 0;

		if ( ! hasTouchUi ) {
			test.info().annotations.push( {
				type: 'task',
				description: 'Touch UI not available in this environment; enable touch=1 and mobile project.',
			} );
			expect( hasTouchUi, 'touch UI must exist when touch=1 on a touch-capable context' ).toBe( true );
			return;
		}

		const box = await steerZone.boundingBox();
		expect( box ).not.toBeNull();

		const cx = box.x + box.width * 0.5;
		const cy = box.y + box.height * 0.5;
		const mx = cx + 40;
		const my = cy - 40;

		const cdp = await context.newCDPSession( page );
		const before = await game.getState();

		await dispatchTouchStart( cdp, cx, cy );
		await dispatchTouchMove( cdp, mx, my );
		await game.step( 30 );

		const during = await game.getState();
		expect( during.input.source ).toBe( 'touch' );
		expect( during.vehicle.speed ).toBeGreaterThan( before.vehicle.speed );

		await dispatchTouchEnd( cdp );
		await game.step( 10 );
		const afterUp = await game.getState();
		expect( afterUp.input.throttle ).toBe( 0 );
		expect( afterUp.input.steer ).toBe( 0 );

		await dispatchTouchStart( cdp, cx, cy );
		await dispatchTouchMove( cdp, cx - 30, cy );
		await game.step( 15 );
		await dispatchTouchCancel( cdp );
		await game.step( 10 );

		const afterCancel = await game.getState();
		expect( afterCancel.input.steer ).toBe( 0 );
		expect( afterCancel.input.throttle ).toBe( 0 );

		await page.setViewportSize( { width: 390, height: 700 } );
		await game.step( 5 );
		const resized = await game.getState();
		expect( Number.isFinite( resized.vehicle.position[ 0 ] ) ).toBe( true );

		await game.screenshot( 'mobile' );
	} );
} );
