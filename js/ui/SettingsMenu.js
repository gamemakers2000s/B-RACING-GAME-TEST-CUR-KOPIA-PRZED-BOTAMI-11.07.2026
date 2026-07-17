/**
 * In-game settings panel (ghost / split toasts / dock).
 */
export class SettingsMenu {

	/**
	 * @param {{ preferences: import('../settings/PlayerPreferences.js').PlayerPreferences }} options
	 */
	constructor( options ) {
		this.preferences = options.preferences;
		/** @type {HTMLElement | null} */
		this.root = null;
		/** @type {HTMLButtonElement | null} */
		this.openBtn = null;
		/** @type {HTMLElement | null} */
		this.panel = null;
		/** @type {(() => void) | null} */
		this._unsub = null;
		this._onKeyDown = ( e ) => {
			if ( e.key === 'Escape' && this.isOpen() ) {
				e.preventDefault();
				this.close();
			}
		};
		this._createDom();
		this._unsub = this.preferences.subscribeSettings( () => this._syncToggles() );
		this._syncToggles();
	}

	isOpen() {
		return Boolean( this.root?.classList.contains( 'is-open' ) );
	}

	open() {
		this.root?.classList.add( 'is-open' );
		this.openBtn?.setAttribute( 'aria-expanded', 'true' );
	}

	close() {
		this.root?.classList.remove( 'is-open' );
		this.openBtn?.setAttribute( 'aria-expanded', 'false' );
	}

	toggle() {
		if ( this.isOpen() ) this.close();
		else this.open();
	}

	destroy() {
		window.removeEventListener( 'keydown', this._onKeyDown );
		this._unsub?.();
		this._unsub = null;
		this.root?.remove();
		this.root = null;
		this.openBtn = null;
		this.panel = null;
		this.preferences = /** @type {any} */ ( null );
	}

	_createDom() {
		document.getElementById( 'settings-menu' )?.remove();
		document.getElementById( 'settings-open' )?.remove();

		const openBtn = document.createElement( 'button' );
		openBtn.type = 'button';
		openBtn.id = 'settings-open';
		openBtn.className = 'settings-open';
		openBtn.setAttribute( 'aria-label', 'Settings' );
		openBtn.setAttribute( 'aria-expanded', 'false' );
		openBtn.setAttribute( 'aria-controls', 'settings-menu' );
		openBtn.setAttribute( 'data-testid', 'settings-open' );
		openBtn.innerHTML =
			'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">' +
			'<path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.03 7.03 0 0 0-1.63-.94l-.36-2.54A.5.5 0 0 0 13.9 2h-3.8a.5.5 0 0 0-.5.42l-.36 2.54c-.59.24-1.13.55-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.7 8.48a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94L2.82 14.72a.5.5 0 0 0-.12.64l1.92 3.32c.14.24.43.34.68.22l2.39-.96c.5.39 1.04.7 1.63.94l.36 2.54c.05.24.26.42.5.42h3.8c.24 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.55 1.63-.94l2.39.96c.25.12.54.02.68-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/>' +
			'</svg>';
		openBtn.addEventListener( 'click', () => this.toggle() );

		const root = document.createElement( 'div' );
		root.id = 'settings-menu';
		root.className = 'settings-menu';
		root.setAttribute( 'data-testid', 'settings-menu' );
		root.innerHTML =
			'<div class="settings-menu__backdrop" data-testid="settings-backdrop"></div>' +
			'<div class="settings-menu__panel ui-panel" role="dialog" aria-label="Settings">' +
				'<div class="settings-menu__header">' +
					'<span class="settings-menu__title">Settings</span>' +
					'<button type="button" class="settings-menu__close" aria-label="Close settings" data-testid="settings-close">×</button>' +
				'</div>' +
				'<label class="settings-menu__row">' +
					'<span>Ghost</span>' +
					'<input type="checkbox" data-setting="ghostEnabled" data-testid="settings-ghost" />' +
				'</label>' +
				'<label class="settings-menu__row">' +
					'<span>Split time toasts</span>' +
					'<input type="checkbox" data-setting="splitToastsEnabled" data-testid="settings-split-toasts" />' +
				'</label>' +
				'<label class="settings-menu__row">' +
					'<span>Dock toasts under lap timer</span>' +
					'<input type="checkbox" data-setting="splitToastsDocked" data-testid="settings-dock-toasts" />' +
				'</label>' +
			'</div>';

		root.querySelector( '.settings-menu__backdrop' )?.addEventListener( 'click', () => this.close() );
		root.querySelector( '.settings-menu__close' )?.addEventListener( 'click', () => this.close() );

		for ( const input of root.querySelectorAll( 'input[data-setting]' ) ) {
			input.addEventListener( 'change', () => {
				const el = /** @type {HTMLInputElement} */ ( input );
				const key = el.getAttribute( 'data-setting' );
				const on = el.checked;
				if ( key === 'ghostEnabled' ) this.preferences.setGhostEnabled( on );
				else if ( key === 'splitToastsEnabled' ) this.preferences.setSplitToastsEnabled( on );
				else if ( key === 'splitToastsDocked' ) this.preferences.setSplitToastsDocked( on );
			} );
		}

		document.body.appendChild( openBtn );
		document.body.appendChild( root );
		window.addEventListener( 'keydown', this._onKeyDown );

		this.openBtn = openBtn;
		this.root = root;
		this.panel = /** @type {HTMLElement | null} */ ( root.querySelector( '.settings-menu__panel' ) );
	}

	_syncToggles() {
		if ( ! this.root ) return;
		const s = this.preferences.getHudSettings();
		const ghost = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="ghostEnabled"]' ) );
		const toasts = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="splitToastsEnabled"]' ) );
		const dock = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="splitToastsDocked"]' ) );
		if ( ghost ) ghost.checked = s.ghostEnabled;
		if ( toasts ) toasts.checked = s.splitToastsEnabled;
		if ( dock ) dock.checked = s.splitToastsDocked;
	}

}
