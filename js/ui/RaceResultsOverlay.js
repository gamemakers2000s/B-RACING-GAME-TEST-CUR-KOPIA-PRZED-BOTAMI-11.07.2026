import { labelForVehicleId } from '../race/RaceLabels.js';
import { PLAYER_VEHICLE_ID } from '../ai/config/BotConstants.js';

/**
 * Post-race results overlay.
 */
export class RaceResultsOverlay {

	/**
	 * @param {{
	 *   onRaceAgain?: () => void,
	 *   onSolo?: () => void,
	 *   onLobby?: () => void,
	 * }} [options]
	 */
	constructor( options = {} ) {
		this._onRaceAgain = typeof options.onRaceAgain === 'function' ? options.onRaceAgain : null;
		this._onSolo = typeof options.onSolo === 'function' ? options.onSolo : null;
		this._onLobby = typeof options.onLobby === 'function' ? options.onLobby : null;
		/** @type {HTMLElement | null} */
		this.root = null;
		/** @type {HTMLElement | null} */
		this.listEl = null;
		/** @type {HTMLElement | null} */
		this.titleEl = null;
		/** @type {HTMLElement | null} */
		this.medalEl = null;
		this._createDom();
	}

	_createDom() {
		document.getElementById( 'race-results' )?.remove();
		const el = document.createElement( 'div' );
		el.id = 'race-results';
		el.className = 'race-results';
		el.setAttribute( 'data-testid', 'race-results' );
		el.hidden = true;
		el.innerHTML =
			'<div class="race-results__panel ui-panel" role="dialog" aria-label="Race results">' +
				'<div class="race-results__title" data-testid="race-results-title">Race complete</div>' +
				'<div class="race-results__medal" hidden></div>' +
				'<ol class="race-results__list" data-testid="race-results-list"></ol>' +
				'<div class="race-results__actions">' +
					'<button type="button" class="race-results__btn" data-testid="race-again">Race again</button>' +
					'<button type="button" class="race-results__btn race-results__btn--secondary" data-testid="race-to-solo">Solo best time</button>' +
					'<button type="button" class="race-results__btn race-results__btn--secondary" data-testid="race-to-lobby">Change setup</button>' +
				'</div>' +
			'</div>';
		document.body.appendChild( el );
		this.root = el;
		this.listEl = el.querySelector( '.race-results__list' );
		this.titleEl = el.querySelector( '.race-results__title' );
		this.medalEl = /** @type {HTMLElement | null} */ ( el.querySelector( '.race-results__medal' ) );

		el.querySelector( '[data-testid="race-again"]' )?.addEventListener( 'click', () => {
			this._onRaceAgain?.();
		} );
		el.querySelector( '[data-testid="race-to-solo"]' )?.addEventListener( 'click', () => {
			this._onSolo?.();
		} );
		el.querySelector( '[data-testid="race-to-lobby"]' )?.addEventListener( 'click', () => {
			this._onLobby?.();
		} );
	}

	/**
	 * @param {{
	 *   standings: { position: number, id: number, label?: string }[],
	 *   playerPosition?: number | null,
	 *   medalEarned?: string | null,
	 * }} result
	 */
	show( result ) {
		if ( ! this.root || ! this.listEl ) return;
		const playerPos = result.playerPosition ?? null;
		if ( this.titleEl ) {
			this.titleEl.textContent = playerPos
				? `Finished P${ playerPos }`
				: 'Race complete';
		}
		if ( this.medalEl ) {
			this.medalEl.textContent = result.medalEarned ?? '';
			this.medalEl.hidden = ! result.medalEarned;
			if ( result.medalEarned ) this.medalEl.setAttribute( 'data-testid', 'results-medal-earned' );
			else this.medalEl.removeAttribute( 'data-testid' );
		}
		this.listEl.innerHTML = result.standings.map( ( row ) => {
			const label = row.label ?? labelForVehicleId( row.id );
			const isPlayer = row.id === PLAYER_VEHICLE_ID;
			return (
				`<li class="race-results__row${ isPlayer ? ' is-player' : '' }">` +
					`<span class="race-results__pos">P${ row.position }</span>` +
					`<span class="race-results__name">${ label }</span>` +
				'</li>'
			);
		} ).join( '' );
		this.root.hidden = false;
	}

	hide() {
		if ( this.root ) this.root.hidden = true;
		this.medalEl?.removeAttribute( 'data-testid' );
	}

	isVisible() {
		return Boolean( this.root && ! this.root.hidden );
	}

	destroy() {
		this.root?.remove();
		this.root = null;
		this.listEl = null;
		this.titleEl = null;
		this.medalEl = null;
		this._onRaceAgain = null;
		this._onSolo = null;
		this._onLobby = null;
	}

}
