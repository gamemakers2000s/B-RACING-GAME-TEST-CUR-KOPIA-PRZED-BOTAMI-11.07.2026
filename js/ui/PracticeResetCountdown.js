export const PRACTICE_RESET_COUNTDOWN_DIGIT_SECONDS = 0.5;
export const PRACTICE_RESET_COUNTDOWN_DIGITS = Object.freeze( [ 3, 2, 1 ] );

const COUNTDOWN_ID = 'practice-reset-countdown';

/**
 * Center-screen 3-2-1 overlay after practice reset. Tick via `tick(dt)` from the game loop.
 */
export class PracticeResetCountdown {

	/**
	 * @param {{ document?: Document }} [options]
	 */
	constructor( options = {} ) {
		this._document = options.document ?? ( typeof document !== 'undefined' ? document : null );
		/** @type {HTMLElement | null} */
		this._root = null;
		/** @type {HTMLElement | null} */
		this._digitEl = null;
		this._active = false;
		this._digitIndex = 0;
		this._elapsed = 0;
		/** @type {(() => void) | null} */
		this._onDone = null;
	}

	isActive() {
		return this._active;
	}

	/**
	 * @param {{ onDone?: () => void }} [options]
	 */
	start( options = {} ) {
		this.cancel();
		this._ensureDom();
		this._active = true;
		this._digitIndex = 0;
		this._elapsed = 0;
		this._onDone = typeof options.onDone === 'function' ? options.onDone : null;
		this._showDigit( PRACTICE_RESET_COUNTDOWN_DIGITS[ 0 ] );
	}

	/**
	 * Advance countdown. Returns true on the frame it completes.
	 *
	 * @param {number} dt
	 * @returns {boolean}
	 */
	tick( dt ) {
		if ( ! this._active ) return false;
		const step = Number.isFinite( dt ) && dt > 0 ? dt : 0;
		this._elapsed += step;

		while ( this._active && this._elapsed >= PRACTICE_RESET_COUNTDOWN_DIGIT_SECONDS ) {
			this._elapsed -= PRACTICE_RESET_COUNTDOWN_DIGIT_SECONDS;
			this._digitIndex ++;
			if ( this._digitIndex >= PRACTICE_RESET_COUNTDOWN_DIGITS.length ) {
				this._finish();
				return true;
			}
			this._showDigit( PRACTICE_RESET_COUNTDOWN_DIGITS[ this._digitIndex ] );
		}
		return false;
	}

	cancel() {
		if ( ! this._active && ! this._root?.classList.contains( 'is-visible' ) ) {
			this._onDone = null;
			return;
		}
		this._active = false;
		this._onDone = null;
		this._digitIndex = 0;
		this._elapsed = 0;
		this._hide();
	}

	destroy() {
		this.cancel();
		this._root?.remove();
		this._root = null;
		this._digitEl = null;
		this._document = null;
	}

	_finish() {
		const done = this._onDone;
		this._active = false;
		this._onDone = null;
		this._hide();
		done?.();
	}

	/**
	 * @param {number} digit
	 */
	_showDigit( digit ) {
		if ( ! this._digitEl || ! this._root ) return;
		this._digitEl.textContent = String( digit );
		this._root.classList.add( 'is-visible' );
		this._root.classList.remove( 'is-pop' );
		void this._root.offsetWidth;
		this._root.classList.add( 'is-pop' );
		this._root.setAttribute( 'aria-label', `Countdown ${ digit }` );
	}

	_hide() {
		this._root?.classList.remove( 'is-visible', 'is-pop' );
		if ( this._digitEl ) this._digitEl.textContent = '';
	}

	_ensureDom() {
		if ( ! this._document ) return;
		let root = this._document.getElementById( COUNTDOWN_ID );
		if ( ! root ) {
			root = this._document.createElement( 'div' );
			root.id = COUNTDOWN_ID;
			root.className = 'practice-reset-countdown';
			root.dataset.testid = 'practice-reset-countdown';
			root.setAttribute( 'aria-live', 'assertive' );
			root.setAttribute( 'aria-atomic', 'true' );

			const digit = this._document.createElement( 'span' );
			digit.className = 'practice-reset-countdown__digit';
			digit.dataset.testid = 'practice-reset-countdown-digit';
			root.appendChild( digit );
			this._document.body.appendChild( root );
		}
		this._root = root;
		this._digitEl = /** @type {HTMLElement | null} */ (
			root.querySelector( '.practice-reset-countdown__digit' )
		);
	}

}

/**
 * Remove countdown overlay from the document (teardown).
 *
 * @param {Document} [doc]
 */
export function clearPracticeResetCountdown( doc = typeof document !== 'undefined' ? document : null ) {
	doc?.getElementById( COUNTDOWN_ID )?.remove();
}
