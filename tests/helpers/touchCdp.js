/**
 * @param {import('@playwright/test').CDPSession} cdp
 * @param {number} cx
 * @param {number} cy
 * @param {number} mx
 * @param {number} my
 */
export async function dispatchTouchGesture( cdp, cx, cy, mx, my ) {
	await cdp.send( 'Input.dispatchTouchEvent', {
		type: 'touchStart',
		touchPoints: [ { x: cx, y: cy, id: 1, radiusX: 1, radiusY: 1, force: 1 } ],
	} );
	await cdp.send( 'Input.dispatchTouchEvent', {
		type: 'touchMove',
		touchPoints: [ { x: mx, y: my, id: 1, radiusX: 1, radiusY: 1, force: 1 } ],
	} );
	await cdp.send( 'Input.dispatchTouchEvent', {
		type: 'touchEnd',
		touchPoints: [],
	} );
}

/**
 * @param {import('@playwright/test').CDPSession} cdp
 * @param {number} cx
 * @param {number} cy
 */
export async function dispatchTouchStart( cdp, cx, cy ) {
	await cdp.send( 'Input.dispatchTouchEvent', {
		type: 'touchStart',
		touchPoints: [ { x: cx, y: cy, id: 1, radiusX: 1, radiusY: 1, force: 1 } ],
	} );
}

/**
 * @param {import('@playwright/test').CDPSession} cdp
 * @param {number} mx
 * @param {number} my
 */
export async function dispatchTouchMove( cdp, mx, my ) {
	await cdp.send( 'Input.dispatchTouchEvent', {
		type: 'touchMove',
		touchPoints: [ { x: mx, y: my, id: 1, radiusX: 1, radiusY: 1, force: 1 } ],
	} );
}

/**
 * @param {import('@playwright/test').CDPSession} cdp
 */
export async function dispatchTouchEnd( cdp ) {
	await cdp.send( 'Input.dispatchTouchEvent', {
		type: 'touchEnd',
		touchPoints: [],
	} );
}

/**
 * @param {import('@playwright/test').CDPSession} cdp
 */
export async function dispatchTouchCancel( cdp ) {
	await cdp.send( 'Input.dispatchTouchEvent', {
		type: 'touchCancel',
		touchPoints: [],
	} );
}
