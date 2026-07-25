import { collectModelBreakdown } from '../debug/ModelGeometryStats.js';

const FPS_SMOOTHING_SECONDS = 0.15;
const DOM_UPDATE_INTERVAL_MS = 150;
const BREAKDOWN_UPDATE_INTERVAL_MS = 500;
const BREAKDOWN_TOP_N = 12;

/**
 * Debug performance overlay: FPS-only pill by default, optional full details panel.
 */
export class PerfOverlay {

	/**
	 * @param {{
	 *   document?: Document,
	 *   preferences?: import('../settings/PlayerPreferences.js').PlayerPreferences | null,
	 * }} [options]
	 */
	constructor( options = {} ) {
		this._document = options.document ?? document;
		this._preferences = options.preferences ?? null;
		this._smoothedFps = 0;
		this._smoothedMs = 0;
		this._hasSample = false;
		this._lastDomUpdateMs = 0;
		this._lastBreakdownMs = 0;
		this._displayedSnapshot = '';
		this._displayedBreakdown = '';
		/** @type {(() => void) | null} */
		this._unsub = null;

		/** @type {HTMLElement | null} */
		this._element = null;
		/** @type {HTMLElement | null} */
		this._fpsEl = null;
		/** @type {HTMLElement | null} */
		this._msEl = null;
		/** @type {HTMLElement | null} */
		this._callsEl = null;
		/** @type {HTMLElement | null} */
		this._trisEl = null;
		/** @type {HTMLElement | null} */
		this._vertsEl = null;
		/** @type {HTMLElement | null} */
		this._geomEl = null;
		/** @type {HTMLElement | null} */
		this._texEl = null;
		/** @type {HTMLElement | null} */
		this._modelsEl = null;
		/** @type {HTMLElement | null} */
		this._detailsEl = null;

		this._onToggleClick = ( e ) => {
			e.preventDefault();
			if ( ! this._preferences ) return;
			this._preferences.setPerfDetailsEnabled( ! this._preferences.getPerfDetailsEnabled() );
		};

		this._createDom();
		this._syncDetailsMode();
		if ( this._preferences ) {
			this._unsub = this._preferences.subscribeSettings( () => this._syncDetailsMode() );
		}
	}

	/**
	 * Sample after `renderer.render`. Dom writes are throttled.
	 *
	 * @param {number} dt
	 * @param {{ info?: { render?: { calls?: number, triangles?: number }, memory?: { geometries?: number, textures?: number } } } | null | undefined} renderer
	 * @param {import('three').Object3D | null | undefined} [scene]
	 */
	update( dt, renderer, scene ) {
		const safeDt = Number.isFinite( dt ) && dt > 0 ? dt : 0;
		if ( safeDt > 0 ) {
			const fpsInstant = 1 / safeDt;
			const msInstant = safeDt * 1000;
			if ( ! this._hasSample ) {
				this._smoothedFps = fpsInstant;
				this._smoothedMs = msInstant;
				this._hasSample = true;
			} else {
				const alpha = 1 - Math.exp( - safeDt / FPS_SMOOTHING_SECONDS );
				this._smoothedFps += ( fpsInstant - this._smoothedFps ) * alpha;
				this._smoothedMs += ( msInstant - this._smoothedMs ) * alpha;
			}
		}

		const now = performance.now();
		if ( now - this._lastDomUpdateMs >= DOM_UPDATE_INTERVAL_MS ) {
			this._lastDomUpdateMs = now;
			this._renderTotals( renderer );
		}

		const detailsOn = this._preferences?.getPerfDetailsEnabled() ?? false;
		if ( detailsOn && scene && now - this._lastBreakdownMs >= BREAKDOWN_UPDATE_INTERVAL_MS ) {
			this._lastBreakdownMs = now;
			this._renderBreakdown( scene );
		}
	}

	destroy() {
		this._unsub?.();
		this._unsub = null;
		this._element?.removeEventListener( 'click', this._onToggleClick );
		this._element?.remove();
		this._element = null;
		this._fpsEl = null;
		this._msEl = null;
		this._callsEl = null;
		this._trisEl = null;
		this._vertsEl = null;
		this._geomEl = null;
		this._texEl = null;
		this._modelsEl = null;
		this._detailsEl = null;
		this._preferences = null;
		this._document = null;
	}

	_syncDetailsMode() {
		if ( ! this._element ) return;
		const detailsOn = this._preferences?.getPerfDetailsEnabled() ?? false;
		this._element.classList.toggle( 'perf-overlay--fps-only', ! detailsOn );
		this._element.classList.toggle( 'perf-overlay--details', detailsOn );
		this._element.setAttribute(
			'aria-label',
			detailsOn ? 'Performance stats (click for FPS only)' : 'FPS (click for details)',
		);
		if ( ! detailsOn ) {
			this._displayedBreakdown = '';
			this._modelsEl?.replaceChildren();
		}
	}

	/**
	 * @param {{ info?: { render?: { calls?: number, triangles?: number }, memory?: { geometries?: number, textures?: number } } } | null | undefined} renderer
	 */
	_renderTotals( renderer ) {
		const render = renderer?.info?.render;
		const memory = renderer?.info?.memory;
		const calls = render?.calls ?? 0;
		const tris = render?.triangles ?? 0;
		const verts = tris * 3;
		const geom = memory?.geometries ?? 0;
		const tex = memory?.textures ?? 0;

		const fpsText = String( Math.round( this._smoothedFps ) );
		const msText = this._smoothedMs.toFixed( 1 );
		const snapshot = `${ fpsText }|${ msText }|${ calls }|${ tris }|${ verts }|${ geom }|${ tex }`;
		if ( snapshot === this._displayedSnapshot ) return;
		this._displayedSnapshot = snapshot;

		if ( this._fpsEl ) this._fpsEl.textContent = fpsText;
		if ( this._msEl ) this._msEl.textContent = msText;
		if ( this._callsEl ) this._callsEl.textContent = String( calls );
		if ( this._trisEl ) this._trisEl.textContent = formatCount( tris );
		if ( this._vertsEl ) this._vertsEl.textContent = formatCount( verts );
		if ( this._geomEl ) this._geomEl.textContent = String( geom );
		if ( this._texEl ) this._texEl.textContent = String( tex );
	}

	/**
	 * @param {import('three').Object3D} scene
	 */
	_renderBreakdown( scene ) {
		if ( ! this._modelsEl || ! this._document ) return;

		const rows = collectModelBreakdown( scene );
		const top = rows.slice( 0, BREAKDOWN_TOP_N );
		const remaining = rows.length - top.length;
		const snapshot = top.map( ( r ) => `${ r.id }:${ r.tris }:${ r.verts }` ).join( '|' )
			+ ( remaining > 0 ? `|+${ remaining }` : '' );
		if ( snapshot === this._displayedBreakdown ) return;
		this._displayedBreakdown = snapshot;

		this._modelsEl.replaceChildren();

		for ( const row of top ) {
			const el = this._document.createElement( 'div' );
			el.className = 'perf-overlay__model';

			const idEl = this._document.createElement( 'span' );
			idEl.className = 'perf-overlay__model-id';
			idEl.textContent = shortenModelId( row.id );
			idEl.title = row.id;

			const statsEl = this._document.createElement( 'span' );
			statsEl.className = 'perf-overlay__model-stats';
			statsEl.textContent = `${ formatCount( row.tris ) } / ${ formatCount( row.verts ) }`;

			el.append( idEl, statsEl );
			this._modelsEl.appendChild( el );
		}

		if ( remaining > 0 ) {
			const more = this._document.createElement( 'div' );
			more.className = 'perf-overlay__model perf-overlay__model--more';
			more.textContent = `+${ remaining } more`;
			this._modelsEl.appendChild( more );
		}
	}

	_createDom() {
		const existing = this._document.getElementById( 'perf-overlay' );
		existing?.remove();

		const element = this._document.createElement( 'section' );
		element.id = 'perf-overlay';
		element.className = 'perf-overlay ui-panel perf-overlay--fps-only';
		element.setAttribute( 'aria-label', 'FPS (click for details)' );
		element.dataset.testid = 'perf-overlay';
		element.title = 'Toggle performance details';
		element.addEventListener( 'click', this._onToggleClick );

		const fpsRow = this._document.createElement( 'div' );
		fpsRow.className = 'perf-overlay__row perf-overlay__row--fps';

		const fpsLabel = this._document.createElement( 'span' );
		fpsLabel.className = 'perf-overlay__label';
		fpsLabel.textContent = 'FPS';

		const fpsValue = this._document.createElement( 'span' );
		fpsValue.className = 'perf-overlay__value perf-overlay__fps';
		fpsValue.dataset.testid = 'perf-overlay-fps';
		fpsValue.textContent = '—';

		fpsRow.append( fpsLabel, fpsValue );
		element.appendChild( fpsRow );

		const details = this._document.createElement( 'div' );
		details.className = 'perf-overlay__details';
		details.dataset.testid = 'perf-overlay-details';

		const rows = [
			[ 'ms', 'ms' ],
			[ 'Draw', 'calls' ],
			[ 'Tris', 'tris' ],
			[ 'Verts', 'verts' ],
			[ 'Geom', 'geom' ],
			[ 'Tex', 'tex' ],
		];

		/** @type {Record<string, HTMLElement>} */
		const valueEls = { fps: fpsValue };
		for ( const [ label, key ] of rows ) {
			const row = this._document.createElement( 'div' );
			row.className = 'perf-overlay__row';

			const labelEl = this._document.createElement( 'span' );
			labelEl.className = 'perf-overlay__label';
			labelEl.textContent = label;

			const valueEl = this._document.createElement( 'span' );
			valueEl.className = 'perf-overlay__value';
			valueEl.dataset.testid = `perf-overlay-${ key }`;
			valueEl.textContent = '—';

			row.append( labelEl, valueEl );
			details.appendChild( row );
			valueEls[ key ] = valueEl;
		}

		const modelsHeader = this._document.createElement( 'div' );
		modelsHeader.className = 'perf-overlay__models-header';
		modelsHeader.textContent = 'Models (tris / verts)';

		const modelsEl = this._document.createElement( 'div' );
		modelsEl.className = 'perf-overlay__models';
		modelsEl.dataset.testid = 'perf-overlay-models';

		details.append( modelsHeader, modelsEl );
		element.appendChild( details );
		this._document.body.appendChild( element );
		this._element = element;
		this._detailsEl = details;
		this._fpsEl = valueEls.fps;
		this._msEl = valueEls.ms;
		this._callsEl = valueEls.calls;
		this._trisEl = valueEls.tris;
		this._vertsEl = valueEls.verts;
		this._geomEl = valueEls.geom;
		this._texEl = valueEls.tex;
		this._modelsEl = modelsEl;
	}

}

/**
 * @param {number} n
 */
function formatCount( n ) {
	if ( n >= 1_000_000 ) return `${ ( n / 1_000_000 ).toFixed( 1 ) }M`;
	if ( n >= 10_000 ) return `${ ( n / 1_000 ).toFixed( 1 ) }k`;
	return String( n );
}

/**
 * @param {string} id
 */
function shortenModelId( id ) {
	return id
		.replace( /^decoration-/, 'd-' )
		.replace( /^vehicle-/, 'v-' )
		.replace( /^track-/, 't-' );
}
