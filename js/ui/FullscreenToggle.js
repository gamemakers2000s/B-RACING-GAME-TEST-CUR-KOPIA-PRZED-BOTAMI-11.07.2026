const ICON_ENTER =
	'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">' +
		'<path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/>' +
	'</svg>';

const ICON_EXIT =
	'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">' +
		'<path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/>' +
	'</svg>';

/**
 * @returns {Element | null}
 */
function fullscreenElement() {
	const doc = /** @type {Document & { webkitFullscreenElement?: Element | null }} */ ( document );
	return document.fullscreenElement || doc.webkitFullscreenElement || null;
}

/**
 * @returns {boolean}
 */
function canFullscreen() {
	const el = /** @type {HTMLElement & { webkitRequestFullscreen?: () => void }} */ ( document.documentElement );
	return Boolean( el.requestFullscreen || el.webkitRequestFullscreen );
}

/**
 * Top-right fullscreen toggle (replaces the former GitHub corner control).
 */
export class FullscreenToggle {

	/**
	 * @param {{ document?: Document }} [options]
	 */
	constructor( options = {} ) {
		this._document = options.document ?? document;
		/** @type {HTMLButtonElement | null} */
		this._button = null;
		this._onClick = () => {
			this.toggle().catch( () => { /* user gesture / policy may reject */ } );
		};
		this._onChange = () => this._sync();
		this._mount();
	}

	/**
	 * @returns {Promise<void>}
	 */
	async toggle() {
		if ( fullscreenElement() ) {
			const doc = /** @type {Document & { webkitExitFullscreen?: () => Promise<void> | void }} */ ( this._document );
			if ( this._document.exitFullscreen ) await this._document.exitFullscreen();
			else if ( doc.webkitExitFullscreen ) await doc.webkitExitFullscreen();
			return;
		}
		const el = /** @type {HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void }} */ (
			this._document.documentElement
		);
		if ( el.requestFullscreen ) await el.requestFullscreen();
		else if ( el.webkitRequestFullscreen ) await el.webkitRequestFullscreen();
	}

	destroy() {
		this._document.removeEventListener( 'fullscreenchange', this._onChange );
		this._document.removeEventListener( 'webkitfullscreenchange', this._onChange );
		this._button?.removeEventListener( 'click', this._onClick );
		this._button?.remove();
		this._button = null;
		this._document = /** @type {any} */ ( null );
	}

	_mount() {
		this._document.getElementById( 'github-link' )?.remove();
		this._document.getElementById( 'fullscreen-toggle' )?.remove();

		if ( ! canFullscreen() ) return;

		const btn = this._document.createElement( 'button' );
		btn.type = 'button';
		btn.id = 'fullscreen-toggle';
		btn.className = 'corner-link fullscreen-toggle';
		btn.setAttribute( 'data-testid', 'fullscreen-toggle' );
		btn.addEventListener( 'click', this._onClick );

		this._document.body.appendChild( btn );
		this._button = btn;
		this._document.addEventListener( 'fullscreenchange', this._onChange );
		this._document.addEventListener( 'webkitfullscreenchange', this._onChange );
		this._sync();
	}

	_sync() {
		if ( ! this._button ) return;
		const active = Boolean( fullscreenElement() );
		this._button.classList.toggle( 'is-active', active );
		this._button.setAttribute( 'aria-pressed', active ? 'true' : 'false' );
		this._button.setAttribute( 'aria-label', active ? 'Exit fullscreen' : 'Enter fullscreen' );
		this._button.title = active ? 'Exit fullscreen' : 'Enter fullscreen';
		this._button.innerHTML = active ? ICON_EXIT : ICON_ENTER;
	}

}
