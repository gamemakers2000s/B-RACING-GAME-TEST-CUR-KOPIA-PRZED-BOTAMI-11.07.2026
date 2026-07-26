const FX_ID = 'practice-reset-fx';

/**
 * @returns {HTMLElement | null}
 */
function ensureFx() {
	if ( typeof document === 'undefined' ) return null;
	let el = document.getElementById( FX_ID );
	if ( el ) return el;
	el = document.createElement( 'div' );
	el.id = FX_ID;
	el.className = 'practice-reset-fx';
	el.dataset.testid = 'practice-reset-fx';
	el.setAttribute( 'aria-hidden', 'true' );
	document.body.appendChild( el );
	return el;
}

/**
 * Play a short fullscreen flash after a successful practice reset (R).
 */
export function playPracticeResetFx() {
	const el = ensureFx();
	if ( ! el ) return;
	el.classList.remove( 'is-playing' );
	// Force reflow so restarting the animation always retriggers.
	void el.offsetWidth;
	el.classList.add( 'is-playing' );
}

/**
 * Remove the overlay (game destroy / teardown).
 */
export function clearPracticeResetFx() {
	if ( typeof document === 'undefined' ) return;
	document.getElementById( FX_ID )?.remove();
}
