const HINT_AUTOHIDE_MS = 9000;

/**
 * Transient control hint shown when a session starts from the lobby.
 * Fades on the first real driving input or after a timeout. Purely cosmetic:
 * no game-state reads, no input capture.
 */
export class ControlHint {

	/**
	 * @param {{ touch?: boolean }} [options]
	 */
	constructor( options = {} ) {
		this._touch = Boolean( options.touch );
		/** @type {HTMLElement | null} */
		this.root = null;
		this._timer = 0;
		this._createDom();
	}

	_createDom() {
		document.getElementById( 'control-hint' )?.remove();
		const el = document.createElement( 'div' );
		el.id = 'control-hint';
		el.className = 'control-hint ui-panel';
		el.setAttribute( 'data-testid', 'control-hint' );
		el.setAttribute( 'role', 'note' );
		el.hidden = true;
		el.innerHTML = this._touch
			? '<span class="control-hint__key">◀ ▶</span> steer · ' +
				'<span class="control-hint__key">pedals</span> accelerate / brake'
			: '<span class="control-hint__key">W A S D</span> / <span class="control-hint__key">← ↑ ↓ →</span> drive · ' +
				'<span class="control-hint__key">R</span> practice reset in Solo';
		document.body.appendChild( el );
		this.root = el;
	}

	show() {
		if ( ! this.root ) return;
		this.root.hidden = false;
		this.root.classList.add( 'is-visible' );
		window.clearTimeout( this._timer );
		this._timer = window.setTimeout( () => this.hide(), HINT_AUTOHIDE_MS );
	}

	hide() {
		window.clearTimeout( this._timer );
		this._timer = 0;
		if ( ! this.root ) return;
		this.root.classList.remove( 'is-visible' );
		this.root.hidden = true;
	}

	/** First driving input dismisses the hint. */
	notifyInput() {
		if ( this.root && ! this.root.hidden ) this.hide();
	}

	destroy() {
		window.clearTimeout( this._timer );
		this._timer = 0;
		this.root?.remove();
		this.root = null;
	}

}
