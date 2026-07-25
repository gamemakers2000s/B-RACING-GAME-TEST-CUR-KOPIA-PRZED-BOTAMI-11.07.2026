function formatTime( seconds ) {
	const minutes = Math.floor( seconds / 60 );
	const rest = seconds - minutes * 60;
	return `${ minutes }:${ rest.toFixed( 3 ).padStart( 6, '0' ) }`;
}

export class SprintResultsOverlay {

	constructor( options = {} ) {
		this._onRestart = typeof options.onRestart === 'function' ? options.onRestart : null;
		this._onLobby = typeof options.onLobby === 'function' ? options.onLobby : null;
		document.getElementById( 'sprint-results' )?.remove();
		const root = document.createElement( 'div' );
		root.id = 'sprint-results';
		root.className = 'race-results';
		root.hidden = true;
		root.setAttribute( 'data-testid', 'sprint-results' );
		root.innerHTML =
			'<div class="race-results__panel ui-panel" role="dialog" aria-label="Sprint result">' +
				'<div class="race-results__title">Sprint complete</div>' +
				'<div class="race-results__medal" hidden></div>' +
				'<div class="sprint-results__time" data-testid="sprint-result-time">0:00.000</div>' +
				'<div class="sprint-results__pb" data-testid="sprint-result-pb"></div>' +
				'<div class="race-results__actions">' +
					'<button type="button" class="race-results__btn" data-testid="sprint-restart">Restart</button>' +
					'<button type="button" class="race-results__btn race-results__btn--secondary" data-testid="sprint-to-lobby">Change setup</button>' +
				'</div>' +
			'</div>';
		document.body.appendChild( root );
		root.querySelector( '[data-testid="sprint-restart"]' )?.addEventListener( 'click', () => {
			this._onRestart?.();
		} );
		root.querySelector( '[data-testid="sprint-to-lobby"]' )?.addEventListener( 'click', () => {
			this._onLobby?.();
		} );
		this.root = root;
		this.timeEl = root.querySelector( '[data-testid="sprint-result-time"]' );
		this.pbEl = root.querySelector( '[data-testid="sprint-result-pb"]' );
		this.medalEl = /** @type {HTMLElement | null} */ ( root.querySelector( '.race-results__medal' ) );
	}

	show( result ) {
		if ( this.timeEl ) this.timeEl.textContent = formatTime( result.time );
		if ( this.pbEl ) this.pbEl.textContent = result.isBest ? 'NEW PERSONAL BEST' : 'SPRINT TIME';
		if ( this.medalEl ) {
			this.medalEl.textContent = result.medalEarned
				? `MEDAL EARNED: ${ String( result.medalEarned ).toUpperCase() }`
				: '';
			this.medalEl.hidden = ! result.medalEarned;
			if ( result.medalEarned ) this.medalEl.setAttribute( 'data-testid', 'results-medal-earned' );
			else this.medalEl.removeAttribute( 'data-testid' );
		}
		if ( this.root ) this.root.hidden = false;
	}

	hide() {
		if ( this.root ) this.root.hidden = true;
		this.medalEl?.removeAttribute( 'data-testid' );
	}

	destroy() {
		this.root?.remove();
		this.root = null;
		this.timeEl = null;
		this.pbEl = null;
		this.medalEl = null;
		this._onRestart = null;
		this._onLobby = null;
	}

}
