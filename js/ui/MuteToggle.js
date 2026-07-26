const ICON_SOUND =
	'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">' +
	'<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/>' +
	'</svg>';
const ICON_MUTED =
	'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">' +
	'<path d="M3 9v6h4l5 5V4L7 9H3zm13.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4-2.7-2.7z"/>' +
	'</svg>';

/**
 * Top-right quick mute toggle (HUD P2 chrome). Drives the same
 * `settings.audioMuted` preference as Settings → Audio; hidden entirely when
 * audio is not constructed (test / `?mute=1`).
 */
export class MuteToggle {

	/**
	 * @param {{
	 *   preferences: import('../settings/PlayerPreferences.js').PlayerPreferences,
	 *   enabled?: boolean,
	 * }} options
	 */
	constructor( options ) {
		this._preferences = options.preferences;
		this._enabled = options.enabled !== false;
		/** @type {HTMLButtonElement | null} */
		this._button = null;
		this._onClick = () => {
			this._preferences.setAudioMuted( ! this._preferences.getAudioMuted() );
		};
		this._mount();
		this._unsub = this._preferences.subscribeSettings( () => this._sync() );
	}

	_mount() {
		document.getElementById( 'mute-toggle' )?.remove();
		if ( ! this._enabled ) return;
		const btn = document.createElement( 'button' );
		btn.type = 'button';
		btn.id = 'mute-toggle';
		btn.className = 'mute-toggle';
		btn.setAttribute( 'data-testid', 'mute-toggle' );
		btn.addEventListener( 'click', this._onClick );
		document.body.appendChild( btn );
		this._button = btn;
		this._sync();
	}

	_sync() {
		if ( ! this._button ) return;
		const muted = this._preferences.getAudioMuted();
		this._button.classList.toggle( 'is-active', muted );
		this._button.setAttribute( 'aria-pressed', muted ? 'true' : 'false' );
		this._button.setAttribute( 'aria-label', muted ? 'Unmute audio' : 'Mute audio' );
		this._button.title = muted ? 'Unmute' : 'Mute';
		this._button.innerHTML = muted ? ICON_MUTED : ICON_SOUND;
	}

	destroy() {
		this._unsub?.();
		this._unsub = null;
		this._button?.removeEventListener( 'click', this._onClick );
		this._button?.remove();
		this._button = null;
		this._preferences = /** @type {any} */ ( null );
	}

}
