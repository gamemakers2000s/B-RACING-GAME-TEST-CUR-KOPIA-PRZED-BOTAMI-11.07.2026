import { renderTrackThumbnail } from './TrackThumbnail.js';
import { formatLobbyTime } from './RaceSetupScreen.js';
import { UI_ICONS } from './icons.js';
import { RACE_MEDAL_ORDER } from '../../RaceMedals.js';
import { MEDAL_ORDER, getTrackTargets, medalForTime, medalRank } from '../../TrackMedals.js';

const TYPE_FILTERS = [
	{ value: 'all', label: 'All' },
	{ value: 'circuit', label: 'Loop' },
	{ value: 'point-to-point', label: 'Sprint' },
];

const DIFFICULTY_LABEL = {
	easy: 'Easy',
	medium: 'Medium',
	hard: 'Hard',
};

const COMPACT_MEDAL_LABELS = {
	bronze: 'B',
	silver: 'S',
	gold: 'G',
	author: 'A',
	easy: 'E',
	medium: 'M',
	hard: 'H',
	expert: 'X',
};

/**
 * @param {string} trackId
 * @param {{
 *   pbSolo?: number | null,
 *   raceMedals?: { wins: Record<string, boolean> } | null,
 * } | null} stats
 */
function progressMarkup( trackId, stats ) {
	const targets = getTrackTargets( trackId );
	if ( ! targets ) return '';
	const soloRank = medalRank( medalForTime( stats?.pbSolo, targets ) );
	const solo = MEDAL_ORDER.map( ( id ) => (
		`<span class="lobby-track-progress__badge${ medalRank( id ) <= soloRank ? ' is-earned' : ''}" ` +
			`aria-label="${ id } Solo medal ${ medalRank( id ) <= soloRank ? 'earned' : 'locked' }">` +
			`${ COMPACT_MEDAL_LABELS[ id ] }</span>`
	) ).join( '' );
	const wins = stats?.raceMedals?.wins ?? {};
	const race = RACE_MEDAL_ORDER.map( ( id ) => (
		`<span class="lobby-track-progress__badge lobby-track-progress__badge--race${ wins[ id ] ? ' is-earned' : ''}" ` +
			`aria-label="${ id } Race win ${ wins[ id ] ? 'earned' : 'locked' }">` +
			`${ COMPACT_MEDAL_LABELS[ id ] }</span>`
	) ).join( '' );
	return `<span class="lobby-track-progress" aria-label="Medal progress">${ solo }${ race }</span>`;
}

/**
 * Track selection screen: responsive card grid with type filter, selected
 * track details panel, Use / Random actions. Data comes from maps/index.json
 * via trackMeta (validated), never hard-coded.
 */
export class TrackSelectScreen {

	/**
	 * @param {{
	 *   onUseTrack?: (trackId: string) => void,
	 *   onRandomTrack?: () => void,
	 *   onBack?: () => void,
	 *   onSelectionChange?: (trackId: string) => void,
	 * }} [callbacks]
	 */
	constructor( callbacks = {} ) {
		this._callbacks = callbacks;
		/** @type {import('./trackMeta.js').TrackMeta[]} */
		this._tracks = [];
		this._selectedId = null;
		this._filter = 'all';
		/** @type {Map<string, HTMLCanvasElement>} */
		this._cardThumbs = new Map();

		const root = document.createElement( 'section' );
		root.id = 'lobby-panel-tracks';
		root.className = 'lobby-screen lobby-tracks';
		root.setAttribute( 'data-testid', 'lobby-tracks' );
		root.setAttribute( 'aria-label', 'Select track' );
		root.hidden = true;

		root.innerHTML =
			'<div class="lobby-tracks__main ui-panel">' +
				'<div class="lobby-tracks__header">' +
					`<h2 class="lobby-panel__title">${ UI_ICONS.pin }Select track</h2>` +
					'<div class="lobby-tracks__filters" role="radiogroup" aria-label="Track type filter">' +
						TYPE_FILTERS.map( ( f ) => (
							`<button type="button" class="lobby-tracks__filter" role="radio" ` +
								`aria-checked="${ f.value === 'all' }" data-filter="${ f.value }" ` +
								`data-testid="lobby-track-filter-${ f.value }">${ f.label }</button>`
						) ).join( '' ) +
					'</div>' +
					`<button type="button" class="lobby-btn lobby-btn--ghost" data-testid="lobby-random-track">${ UI_ICONS.shuffle }Random track</button>` +
				'</div>' +
				'<div class="lobby-tracks__grid" data-testid="lobby-track-grid"></div>' +
			'</div>' +

			'<aside class="lobby-tracks__details ui-panel" data-testid="lobby-track-details">' +
				'<canvas class="lobby-tracks__detail-thumb" data-testid="lobby-detail-thumb" width="360" height="200"></canvas>' +
				'<h3 class="lobby-tracks__detail-name" data-testid="lobby-detail-name">—</h3>' +
				'<p class="lobby-tracks__detail-desc" data-testid="lobby-detail-desc">—</p>' +
				'<div class="lobby-tracks__detail-stats">' +
					'<div class="lobby-stat"><span class="lobby-stat__label">Type</span>' +
						'<span class="lobby-stat__value" data-testid="lobby-detail-type">—</span></div>' +
					'<div class="lobby-stat"><span class="lobby-stat__label">Difficulty</span>' +
						'<span class="lobby-stat__value" data-testid="lobby-detail-difficulty">—</span></div>' +
					'<div class="lobby-stat"><span class="lobby-stat__label">Length</span>' +
						'<span class="lobby-stat__value" data-testid="lobby-detail-length">—</span></div>' +
					'<div class="lobby-stat"><span class="lobby-stat__label">Checkpoints</span>' +
						'<span class="lobby-stat__value" data-testid="lobby-detail-cps">—</span></div>' +
				'</div>' +
				'<div class="lobby-tracks__detail-records">' +
					'<div class="lobby-stat"><span class="lobby-stat__label">PB solo time</span>' +
						'<span class="lobby-stat__value" data-testid="lobby-detail-pb">—</span></div>' +
					'<div class="lobby-stat"><span class="lobby-stat__label">Best race position</span>' +
						'<span class="lobby-stat__value lobby-stat__value--accent" data-testid="lobby-detail-pos">—</span></div>' +
					'<div class="lobby-tracks__detail-progress" data-testid="lobby-detail-medals"></div>' +
				'</div>' +
				'<button type="button" class="lobby-cta lobby-cta--use" data-testid="lobby-use-track">' +
					`<span class="lobby-cta__label">${ UI_ICONS.play }Use track</span>` +
				'</button>' +
				'<div class="lobby-tracks__detail-actions">' +
					`<button type="button" class="lobby-btn lobby-btn--ghost" data-testid="lobby-back-to-setup">${ UI_ICONS.arrowLeft }Back to setup</button>` +
					`<button type="button" class="lobby-btn lobby-btn--ghost" data-testid="lobby-random-track-detail">${ UI_ICONS.shuffle }Random track</button>` +
				'</div>' +
			'</aside>';

		root.querySelector( '.lobby-tracks__filters' )?.addEventListener( 'click', ( event ) => {
			const btn = /** @type {HTMLElement} */ ( event.target ).closest( '.lobby-tracks__filter' );
			if ( ! btn ) return;
			this._filter = btn.getAttribute( 'data-filter' ) ?? 'all';
			for ( const el of root.querySelectorAll( '.lobby-tracks__filter' ) ) {
				el.setAttribute( 'aria-checked', String( el === btn ) );
			}
			this._renderGrid();
		} );
		root.querySelector( '[data-testid="lobby-track-grid"]' )?.addEventListener( 'click', ( event ) => {
			const card = /** @type {HTMLElement} */ ( event.target ).closest( '.lobby-track-card' );
			if ( ! card || card.getAttribute( 'aria-disabled' ) === 'true' ) return;
			const id = card.getAttribute( 'data-track-id' );
			if ( id ) this.select( id );
		} );
		root.querySelector( '[data-testid="lobby-use-track"]' )?.addEventListener( 'click', () => {
			if ( this._selectedId ) this._callbacks.onUseTrack?.( this._selectedId );
		} );
		for ( const button of root.querySelectorAll(
			'[data-testid="lobby-random-track"], [data-testid="lobby-random-track-detail"]',
		) ) {
			button.addEventListener( 'click', () => this._callbacks.onRandomTrack?.() );
		}
		root.querySelector( '[data-testid="lobby-back-to-setup"]' )?.addEventListener( 'click', () => {
			this._callbacks.onBack?.();
		} );

		this.root = root;
		this._gridEl = /** @type {HTMLElement | null} */ (
			root.querySelector( '[data-testid="lobby-track-grid"]' )
		);
		this._detailThumb = /** @type {HTMLCanvasElement | null} */ (
			root.querySelector( '[data-testid="lobby-detail-thumb"]' )
		);
	}

	/**
	 * @param {import('./trackMeta.js').TrackMeta[]} tracks
	 * @param {string} selectedId
	 */
	setTracks( tracks, selectedId ) {
		this._tracks = Array.isArray( tracks ) ? tracks : [];
		this._renderGrid();
		if ( selectedId ) this.select( selectedId );
	}

	/**
	 * @param {string} trackId
	 */
	select( trackId ) {
		this._selectedId = trackId;
		this._callbacks.onSelectionChange?.( trackId );
		if ( this._gridEl ) {
			for ( const card of this._gridEl.querySelectorAll( '.lobby-track-card' ) ) {
				const selected = card.getAttribute( 'data-track-id' ) === trackId;
				card.classList.toggle( 'is-selected', selected );
				card.setAttribute( 'aria-checked', String( selected ) );
			}
		}
		this._syncDetails();
	}

	_renderGrid() {
		if ( ! this._gridEl ) return;
		this._cardThumbs.clear();
		const visible = this._tracks.filter(
			( track ) => this._filter === 'all' || track.layout === this._filter,
		);
		this._gridEl.classList.toggle( 'is-compact-library', visible.length <= 4 );
		if ( visible.length === 0 ) {
			this._gridEl.innerHTML = '<p class="lobby-tracks__empty">No tracks match this filter.</p>';
			return;
		}
		this._gridEl.innerHTML = visible.map( ( track ) => {
			const sprint = track.layout === 'point-to-point';
			const typeLabel = sprint ? 'Sprint' : 'Loop';
			const stats = this._statsFor?.( track.id ) ?? null;
			return (
				`<button type="button" class="lobby-track-card${ track.valid ? '' : ' is-invalid' }" ` +
					`role="radio" aria-checked="${ track.id === this._selectedId }" ` +
					`aria-disabled="${ String( ! track.valid ) }" ` +
					`data-track-id="${ track.id }" data-testid="lobby-track-card-${ track.id }">` +
					`<canvas class="lobby-track-card__thumb" width="200" height="112"></canvas>` +
					`<span class="lobby-track-card__check" aria-hidden="true">✓</span>` +
					`<span class="lobby-track-card__name">${ track.name }</span>` +
					`<span class="lobby-track-card__meta">` +
						`<span class="lobby-badge lobby-badge--type${ sprint ? ' lobby-badge--sprint' : ''}" ` +
							`data-testid="lobby-track-type-${ track.id }">${ typeLabel }</span>` +
						`<span class="lobby-badge lobby-badge--difficulty lobby-badge--${ track.difficulty }">` +
							`${ DIFFICULTY_LABEL[ track.difficulty ] ?? track.difficulty }</span>` +
						`<span class="lobby-track-card__length">${ track.valid ? `≈${ track.lengthMeters } m` : 'invalid' }</span>` +
					'</span>' +
					progressMarkup( track.id, stats ) +
				'</button>'
			);
		} ).join( '' );
		for ( const card of this._gridEl.querySelectorAll( '.lobby-track-card' ) ) {
			const id = card.getAttribute( 'data-track-id' );
			const track = this._tracks.find( ( t ) => t.id === id );
			const canvas = card.querySelector( 'canvas' );
			if ( track && canvas instanceof HTMLCanvasElement ) {
				renderTrackThumbnail( canvas, track );
			}
		}
	}

	_syncDetails() {
		const track = this._tracks.find( ( t ) => t.id === this._selectedId ) ?? null;
		const set = ( testId, value ) => {
			const el = this.root.querySelector( `[data-testid="${ testId }"]` );
			if ( el ) el.textContent = value;
		};
		if ( this._detailThumb ) {
			if ( track ) renderTrackThumbnail( this._detailThumb, track );
			else {
				const ctx = this._detailThumb.getContext( '2d' );
				ctx?.clearRect( 0, 0, this._detailThumb.width, this._detailThumb.height );
			}
		}
		set( 'lobby-detail-name', track?.name ?? '—' );
		const sprint = track?.layout === 'point-to-point';
		set(
			'lobby-detail-desc',
			track
				? ( sprint
					? 'Point-to-point sprint: one flat-out run from start to finish — no laps.'
					: 'Closed loop circuit: race laps and cross the finish line first.' )
				: '—',
		);
		set( 'lobby-detail-type', track ? ( sprint ? 'Sprint (point-to-point)' : 'Loop (circuit)' ) : '—' );
		set( 'lobby-detail-difficulty', track ? DIFFICULTY_LABEL[ track.difficulty ] ?? '—' : '—' );
		set( 'lobby-detail-length', track && track.valid ? `≈ ${ track.lengthMeters } m` : '—' );
		set( 'lobby-detail-cps', track ? String( track.checkpoints.length ) : '—' );

		const stats = this._statsFor?.( this._selectedId ) ?? null;
		set( 'lobby-detail-pb', formatLobbyTime( stats?.pbSolo ) );
		set(
			'lobby-detail-pos',
			Number.isInteger( stats?.bestRacePos ) ? `P${ stats?.bestRacePos }` : '—',
		);
		const progress = this.root.querySelector( '[data-testid="lobby-detail-medals"]' );
		if ( progress ) progress.innerHTML = track ? progressMarkup( track.id, stats ) : '';

		const useBtn = /** @type {HTMLButtonElement | null} */ (
			this.root.querySelector( '[data-testid="lobby-use-track"]' )
		);
		if ( useBtn ) useBtn.disabled = ! track || ! track.valid;
	}

	/**
	 * Provide per-track PB / best position lookup (called on every sync).
	 * @param {(trackId: string | null) => {
	 *   pbSolo: number | null,
	 *   bestRacePos: number | null,
	 *   raceMedals?: { wins: Record<string, boolean> } | null,
	 * }} fn
	 */
	setStatsProvider( fn ) {
		this._statsFor = typeof fn === 'function' ? fn : null;
	}

	/** Refresh record values (e.g. after a race finish). */
	refreshStats() {
		this._syncDetails();
	}

}
