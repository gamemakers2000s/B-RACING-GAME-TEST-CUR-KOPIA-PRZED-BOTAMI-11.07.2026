const ICON_PAUSE =
	'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">' +
	'<path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z"/>' +
	'</svg>';

/**
 * HUD pause chrome: top-right pause button + centered overlay with
 * Resume / Restart / Change setup. Opening the overlay pauses the app via
 * callbacks wired in GameApp; Esc handling lives in GameApp (single owner).
 */
export class PauseMenu {

	/**
	 * @param {{
	 *   onPause?: () => void,
	 *   onResume?: () => void,
	 *   onRestart?: () => void,
	 *   onLobby?: () => void,
	 * }} [callbacks]
	 */
	constructor( callbacks = {} ) {
		this._callbacks = callbacks;
		/** @type {HTMLButtonElement | null} */
		this.button = null;
		/** @type {HTMLElement | null} */
		this.root = null;
		this._createDom();
	}

	_createDom() {
		document.getElementById( 'pause-toggle' )?.remove();
		document.getElementById( 'pause-menu' )?.remove();

		const btn = document.createElement( 'button' );
		btn.type = 'button';
		btn.id = 'pause-toggle';
		btn.className = 'pause-toggle';
		btn.setAttribute( 'aria-label', 'Pause' );
		btn.setAttribute( 'aria-expanded', 'false' );
		btn.setAttribute( 'aria-controls', 'pause-menu' );
		btn.setAttribute( 'data-testid', 'pause-toggle' );
		btn.innerHTML = ICON_PAUSE;
		btn.addEventListener( 'click', () => this.open() );

		const root = document.createElement( 'div' );
		root.id = 'pause-menu';
		root.className = 'pause-menu';
		root.setAttribute( 'data-testid', 'pause-menu' );
		root.hidden = true;
		root.innerHTML =
			'<div class="pause-menu__backdrop" data-testid="pause-backdrop"></div>' +
			'<div class="pause-menu__panel ui-panel" role="dialog" aria-label="Paused">' +
				'<div class="pause-menu__title">Paused</div>' +
				'<div class="pause-menu__actions">' +
					'<button type="button" class="pause-menu__btn pause-menu__btn--primary" data-testid="pause-resume">Resume</button>' +
					'<button type="button" class="pause-menu__btn" data-testid="pause-restart">Restart session</button>' +
					'<button type="button" class="pause-menu__btn pause-menu__btn--ghost" data-testid="pause-lobby">Change setup</button>' +
				'</div>' +
			'</div>';

		root.querySelector( '[data-testid="pause-backdrop"]' )?.addEventListener( 'click', () => this.close() );
		root.querySelector( '[data-testid="pause-resume"]' )?.addEventListener( 'click', () => this.close() );
		root.querySelector( '[data-testid="pause-restart"]' )?.addEventListener( 'click', () => {
			this._callbacks.onRestart?.();
		} );
		root.querySelector( '[data-testid="pause-lobby"]' )?.addEventListener( 'click', () => {
			this._callbacks.onLobby?.();
		} );

		document.body.appendChild( btn );
		document.body.appendChild( root );
		this.button = btn;
		this.root = root;
	}

	isOpen() {
		return Boolean( this.root && ! this.root.hidden );
	}

	open() {
		if ( ! this.root || this.isOpen() ) return;
		this.root.hidden = false;
		this.button?.setAttribute( 'aria-expanded', 'true' );
		this._callbacks.onPause?.();
		/** @type {HTMLElement | null} */ (
			this.root.querySelector( '[data-testid="pause-resume"]' )
		)?.focus();
	}

	close() {
		if ( ! this.root || ! this.isOpen() ) return;
		this.root.hidden = true;
		this.button?.setAttribute( 'aria-expanded', 'false' );
		this._callbacks.onResume?.();
	}

	/** Close without resuming (another surface takes over, e.g. lobby). */
	dismiss() {
		if ( ! this.root || ! this.isOpen() ) return;
		this.root.hidden = true;
		this.button?.setAttribute( 'aria-expanded', 'false' );
	}

	destroy() {
		this.root?.remove();
		this.root = null;
		this.button?.remove();
		this.button = null;
	}

}
