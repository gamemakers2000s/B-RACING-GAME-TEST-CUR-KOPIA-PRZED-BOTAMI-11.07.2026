/**
 * Race position / lap HUD (top-left companion to lap timer).
 */

/**
 * Compact standings fingerprint for dirty-checking list rebuilds.
 *
 * @param {ReadonlyArray<{ position: number, id: number, label: string, isPlayer?: boolean }>} standings
 */
export function raceHudStandingsKey( standings ) {
	if ( ! Array.isArray( standings ) || standings.length === 0 ) return '';
	let key = '';
	for ( let index = 0; index < standings.length; index ++ ) {
		const row = standings[ index ];
		if ( index > 0 ) key += '|';
		key += `${ row.position }:${ row.id }:${ row.label }:${ row.isPlayer ? 1 : 0 }`;
	}
	return key;
}

export class RaceHud {

	constructor() {
		/** @type {HTMLElement | null} */
		this.root = null;
		/** @type {HTMLElement | null} */
		this.positionEl = null;
		/** @type {HTMLElement | null} */
		this.lapEl = null;
		/** @type {HTMLElement | null} */
		this.progressEl = null;
		/** @type {HTMLElement | null} */
		this.progressFillEl = null;
		/** @type {HTMLElement | null} */
		this.listEl = null;
		/** @type {string | null} */
		this._lastPositionText = null;
		/** @type {string | null} */
		this._lastLapText = null;
		/** @type {boolean | null} */
		this._lastProgressHidden = null;
		/** @type {string | null} */
		this._lastProgressWidth = null;
		/** @type {string | null} */
		this._lastStandingsKey = null;
		this._createDom();
	}

	_createDom() {
		document.getElementById( 'race-hud' )?.remove();
		const el = document.createElement( 'div' );
		el.id = 'race-hud';
		el.className = 'race-hud ui-panel';
		el.setAttribute( 'data-testid', 'race-hud' );
		el.hidden = true;
		el.innerHTML =
			'<div class="race-hud__position" data-testid="race-position">P-</div>' +
			'<div class="race-hud__lap" data-testid="race-lap">LAP 1 / 3</div>' +
			'<div class="race-hud__progress" data-testid="race-progress" hidden>' +
				'<div class="race-hud__progress-fill" data-testid="race-progress-fill"></div>' +
			'</div>' +
			'<ol class="race-hud__list" data-testid="race-standings"></ol>';
		document.body.appendChild( el );
		this.root = el;
		this.positionEl = el.querySelector( '.race-hud__position' );
		this.lapEl = el.querySelector( '.race-hud__lap' );
		this.progressEl = el.querySelector( '.race-hud__progress' );
		this.progressFillEl = el.querySelector( '.race-hud__progress-fill' );
		this.listEl = el.querySelector( '.race-hud__list' );
	}

	show() {
		if ( this.root ) this.root.hidden = false;
	}

	hide() {
		if ( this.root ) this.root.hidden = true;
	}

	/**
	 * @param {{
	 *   playerPosition: number | null,
	 *   fieldSize?: number,
	 *   currentLap: number,
	 *   totalLaps: number,
	 *   layout?: 'circuit' | 'point-to-point',
	 *   progress?: number,
	 *   standings: { position: number, id: number, label: string, isPlayer?: boolean }[],
	 * }} state
	 */
	update( state ) {
		if ( ! this.root ) return;
		const pos = state.playerPosition;
		if ( this.positionEl ) {
			const field = Number.isInteger( state.fieldSize ) && /** @type {number} */ ( state.fieldSize ) > 0
				? ` / ${ state.fieldSize }`
				: '';
			const positionText = pos ? `P${ pos }${ field }` : 'P-';
			if ( positionText !== this._lastPositionText ) {
				this._lastPositionText = positionText;
				this.positionEl.textContent = positionText;
			}
		}
		const sprint = state.layout === 'point-to-point';
		if ( this.lapEl ) {
			let lapText;
			if ( sprint ) {
				const progress = Math.round( Math.max( 0, Math.min( 1, state.progress ?? 0 ) ) * 100 );
				lapText = `SPRINT · ${ progress }%`;
			} else {
				const current = Math.min( Math.max( 1, state.currentLap ), state.totalLaps );
				lapText = current === state.totalLaps && state.totalLaps > 1
					? `FINAL LAP ${ current } / ${ state.totalLaps }`
					: `LAP ${ current } / ${ state.totalLaps }`;
			}
			if ( lapText !== this._lastLapText ) {
				this._lastLapText = lapText;
				this.lapEl.textContent = lapText;
			}
		}
		// Sprint progress bar gives a glanceable run-to-finish read.
		if ( this.progressEl && this.progressFillEl ) {
			if ( this._lastProgressHidden !== ! sprint ) {
				this._lastProgressHidden = ! sprint;
				this.progressEl.hidden = ! sprint;
			}
			if ( sprint ) {
				const value = Math.max( 0, Math.min( 1, state.progress ?? 0 ) );
				const width = `${ ( value * 100 ).toFixed( 1 ) }%`;
				if ( width !== this._lastProgressWidth ) {
					this._lastProgressWidth = width;
					this.progressFillEl.style.width = width;
					this.progressEl.setAttribute( 'aria-label', `Sprint progress ${ Math.round( value * 100 ) }%` );
				}
			}
		}
		if ( this.listEl ) {
			const standingsKey = raceHudStandingsKey( state.standings );
			if ( standingsKey !== this._lastStandingsKey ) {
				this._lastStandingsKey = standingsKey;
				this.listEl.innerHTML = state.standings.map( ( row ) => (
					`<li class="race-hud__row${ row.isPlayer ? ' is-player' : '' }">` +
						`<span class="race-hud__pos">${ row.position }</span>` +
						`<span class="race-hud__name">${ row.label }</span>` +
					'</li>'
				) ).join( '' );
			}
		}
	}

	destroy() {
		this.root?.remove();
		this.root = null;
		this.positionEl = null;
		this.lapEl = null;
		this.progressEl = null;
		this.progressFillEl = null;
		this.listEl = null;
		this._lastPositionText = null;
		this._lastLapText = null;
		this._lastProgressHidden = null;
		this._lastProgressWidth = null;
		this._lastStandingsKey = null;
	}

}
