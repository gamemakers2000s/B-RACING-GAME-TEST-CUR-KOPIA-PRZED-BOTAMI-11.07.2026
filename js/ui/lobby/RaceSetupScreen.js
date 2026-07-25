import { RACE_LAP_OPTIONS } from '../../race/GameMode.js';
import { RACE_MEDAL_ORDER, emptyRaceMedals } from '../../RaceMedals.js';
import { PLAYER_VEHICLES } from '../../settings/PlayerVehicles.js';
import {
	MEDAL_ORDER,
	getTrackTargets,
	medalForTime,
	medalRank,
} from '../../TrackMedals.js';
import { createSegmentedControl } from './controls.js';
import { UI_ICONS } from './icons.js';
import { renderTrackThumbnail } from './TrackThumbnail.js';

const DIFFICULTY_OPTIONS = [
	{ value: 'easy', label: 'Easy' },
	{ value: 'medium', label: 'Medium' },
	{ value: 'hard', label: 'Hard' },
	{ value: 'expert', label: 'Expert' },
];

const OPPONENT_OPTIONS = [ 1, 3, 5 ].map( ( n ) => ( { value: String( n ), label: String( n ) } ) );
const SOLO_BADGE_LABELS = { bronze: 'B', silver: 'S', gold: 'G', author: 'A' };
const RACE_BADGE_LABELS = { easy: 'E', medium: 'M', hard: 'H', expert: 'X' };

/**
 * @param {number | null | undefined} seconds
 * @returns {string}
 */
export function formatLobbyTime( seconds ) {
	if ( ! Number.isFinite( seconds ) || /** @type {number} */ ( seconds ) < 0 ) return '—';
	const t = /** @type {number} */ ( seconds );
	const m = Math.floor( t / 60 );
	const s = t - m * 60;
	return `${ String( m ).padStart( 2, '0' ) }:${ s.toFixed( 3 ).padStart( 6, '0' ) }`;
}

/**
 * @param {'solo' | 'race'} family
 * @param {readonly string[]} ids
 * @param {Record<string, string>} labels
 */
function medalMarkup( family, ids, labels ) {
	return ids.map( ( id ) => (
		`<span class="lobby-medal lobby-medal--${ family } lobby-medal--${ id } is-locked" ` +
			`data-testid="medal-badge-${ family }-${ id }" aria-label="${ id } medal locked" title="${ id }">` +
			`<span aria-hidden="true">${ labels[ id ] }</span>` +
		'</span>'
	) ).join( '' );
}

function goalsAndMedalsMarkup() {
	return (
		'<section class="track-goals" data-testid="track-goals" aria-labelledby="track-goals-title">' +
			'<div class="track-goals__heading">' +
				'<h3 id="track-goals-title">Track goals</h3>' +
				'<span>Next targets</span>' +
			'</div>' +
			'<div class="track-goals__goal track-goals__goal--solo">' +
				UI_ICONS.timer +
				'<p data-testid="goal-solo-next">SOLO — NO MEDAL TARGETS</p>' +
				`<span class="track-goals__count" data-testid="goal-solo-count">0/${ MEDAL_ORDER.length }</span>` +
				'<span class="track-goals__medal-group" aria-label="Solo medal progress">' +
					medalMarkup( 'solo', MEDAL_ORDER, SOLO_BADGE_LABELS ) +
				'</span>' +
			'</div>' +
			'<div class="track-goals__goal track-goals__goal--race">' +
				UI_ICONS.trophy +
				'<p data-testid="goal-race-next">RACE — NO WIN TARGETS</p>' +
				`<span class="track-goals__count" data-testid="goal-race-count">0/${ RACE_MEDAL_ORDER.length }</span>` +
				'<span class="track-goals__medal-group" aria-label="Race win progress">' +
					medalMarkup( 'race', RACE_MEDAL_ORDER, RACE_BADGE_LABELS ) +
				'</span>' +
			'</div>' +
		'</section>'
	);
}

/**
 * Desktop bento and compact RACE tab. The gameplay callbacks stay identical to
 * the previous screen; only their presentation and discoverability change.
 */
export class RaceSetupScreen {

	/**
	 * @param {{
	 *   onStartRace?: () => void,
	 *   onStartSolo?: () => void,
	 *   onQuickRace?: () => void,
 *   onCampaign?: () => void,
	 *   onOpenTrackSelect?: () => void,
	 *   onOpenVehiclePicker?: (opener?: HTMLElement | null) => void,
	 *   onGameModeChange?: (change: { mode?: string, raceLaps?: number }) => void,
	 *   onBotSettingsChange?: (change: { opponents?: number, difficulty?: string }) => void,
	 *   onVehicleChange?: (vehicleId: string) => void,
	 * }} [callbacks]
	 */
	constructor( callbacks = {} ) {
		this._callbacks = callbacks;
		this._tracks = [];
		this._selectedTrackId = 'default';

		const root = document.createElement( 'section' );
		root.id = 'lobby-panel-race';
		root.className = 'lobby-screen lobby-setup';
		root.setAttribute( 'data-testid', 'lobby-setup' );
		root.setAttribute( 'aria-label', 'Race setup' );

		root.innerHTML =
			'<div class="lobby-setup__config ui-panel">' +
				`<h2 class="lobby-panel__title">${ UI_ICONS.flag }Track &amp; race setup</h2>` +
				'<div class="lobby-setup__track-row">' +
					'<button type="button" class="lobby-track-card-button" data-testid="lobby-open-tracks" aria-label="Open track selection">' +
						'<canvas class="lobby-setup__track-thumb" data-testid="lobby-setup-track-thumb" width="152" height="86"></canvas>' +
						'<span class="lobby-setup__track-info">' +
							'<span class="lobby-setup__track-name" data-testid="lobby-setup-track-name">—</span>' +
							'<span class="lobby-badge lobby-badge--type" data-testid="lobby-setup-track-type">LOOP</span>' +
						'</span>' +
						UI_ICONS.arrowRight.replace( 'ui-icon', 'ui-icon lobby-setup__track-chevron' ) +
					'</button>' +
				'</div>' +
				'<div class="lobby-setup__fields" data-testid="lobby-setup-fields"></div>' +
				goalsAndMedalsMarkup() +
				'<div class="lobby-track-records" aria-label="Track records">' +
					'<span>PB <b data-testid="lobby-pb-solo">—</b></span>' +
					'<span>Best race <b data-testid="lobby-best-position">—</b></span>' +
				'</div>' +
				'<div class="lobby-setup__bot-status" data-testid="lobby-bot-status" aria-live="polite"></div>' +
			'</div>' +

			'<div class="lobby-setup__cta ui-panel">' +
				'<button type="button" class="lobby-cta" data-testid="lobby-start-race">' +
					`<span class="lobby-cta__label">${ UI_ICONS.play }Race</span>` +
				'</button>' +
				'<span class="lobby-setup__cta-kicker">Starting grid</span>' +
				'<strong class="lobby-setup__countdown">3 · 2 · 1</strong>' +
				'<div class="lobby-setup__secondary-actions">' +
					'<button type="button" class="lobby-btn lobby-btn--secondary" data-testid="lobby-start-solo">Solo</button>' +
					'<button type="button" class="lobby-btn lobby-btn--secondary" data-testid="lobby-quick-race">Quick race</button>' +
					'<button type="button" class="lobby-btn lobby-btn--secondary lobby-btn--campaign" data-testid="lobby-campaign">Campaign</button>' +
				'</div>' +
			'</div>' +

			'<div class="lobby-setup__you ui-panel">' +
				'<div class="lobby-vehicle">' +
					`<button type="button" class="lobby-vehicle__arrow" data-testid="lobby-vehicle-prev" aria-label="Previous vehicle">${ UI_ICONS.arrowLeft }</button>` +
					'<div class="lobby-vehicle__info">' +
						'<img class="lobby-vehicle__preview" data-testid="lobby-vehicle-preview" width="480" height="270" alt="" decoding="async">' +
						'<span class="lobby-vehicle__label">Garage</span>' +
						'<span class="lobby-vehicle__name" data-testid="lobby-vehicle-name">—</span>' +
						`<span class="lobby-vehicle__position" data-testid="lobby-vehicle-position-summary">1/${ PLAYER_VEHICLES.length }</span>` +
					'</div>' +
					`<button type="button" class="lobby-vehicle__arrow" data-testid="lobby-vehicle-next" aria-label="Next vehicle">${ UI_ICONS.arrowRight }</button>` +
				'</div>' +
				'<button type="button" class="lobby-btn lobby-vehicle__change" data-testid="lobby-change-vehicle">' +
					`Change ${ UI_ICONS.arrowRight }` +
				'</button>' +
			'</div>';

		const fields = /** @type {HTMLElement} */ ( root.querySelector( '.lobby-setup__fields' ) );
		this._lapsControl = createSegmentedControl( {
			label: 'Laps',
			icon: UI_ICONS.laps,
			testId: 'lobby-laps',
			options: RACE_LAP_OPTIONS.map( ( n ) => ( { value: String( n ), label: String( n ) } ) ),
			value: '3',
			onChange: ( next ) => this._callbacks.onGameModeChange?.( { raceLaps: Number( next ) } ),
		} );
		this._opponentsControl = createSegmentedControl( {
			label: 'Opponents',
			icon: UI_ICONS.opponents,
			testId: 'lobby-opponents',
			options: OPPONENT_OPTIONS,
			value: '3',
			onChange: ( next ) => this._callbacks.onBotSettingsChange?.( { opponents: Number( next ) } ),
		} );
		this._difficultyControl = createSegmentedControl( {
			label: 'Difficulty',
			icon: UI_ICONS.difficulty,
			testId: 'lobby-difficulty',
			options: DIFFICULTY_OPTIONS,
			value: 'medium',
			onChange: ( next ) => this._callbacks.onBotSettingsChange?.( { difficulty: next } ),
		} );
		fields.append( this._lapsControl.root, this._opponentsControl.root, this._difficultyControl.root );

		root.querySelector( '[data-testid="lobby-open-tracks"]' )?.addEventListener(
			'click',
			() => this._callbacks.onOpenTrackSelect?.(),
		);
		root.querySelector( '[data-testid="lobby-start-race"]' )?.addEventListener(
			'click',
			() => this._callbacks.onStartRace?.(),
		);
		root.querySelector( '[data-testid="lobby-start-solo"]' )?.addEventListener(
			'click',
			() => this._callbacks.onStartSolo?.(),
		);
		root.querySelector( '[data-testid="lobby-quick-race"]' )?.addEventListener(
			'click',
			() => this._callbacks.onQuickRace?.(),
		);
		root.querySelector( '[data-testid="lobby-campaign"]' )?.addEventListener(
			'click',
			() => this._callbacks.onCampaign?.(),
		);
		root.querySelector( '[data-testid="lobby-vehicle-prev"]' )?.addEventListener(
			'click',
			() => this._cycleVehicle( - 1 ),
		);
		root.querySelector( '[data-testid="lobby-vehicle-next"]' )?.addEventListener(
			'click',
			() => this._cycleVehicle( 1 ),
		);
		root.querySelector( '[data-testid="lobby-change-vehicle"]' )?.addEventListener( 'click', ( event ) => {
			this._callbacks.onOpenVehiclePicker?.( /** @type {HTMLElement} */ ( event.currentTarget ) );
		} );

		this.root = root;
		this._thumb = /** @type {HTMLCanvasElement | null} */ (
			root.querySelector( '[data-testid="lobby-setup-track-thumb"]' )
		);
	}

	/**
	 * @param {number} direction
	 */
	_cycleVehicle( direction ) {
		const current = this._vehicleId ?? PLAYER_VEHICLES[ 0 ]?.id;
		const index = PLAYER_VEHICLES.findIndex( ( vehicle ) => vehicle.id === current );
		const next = PLAYER_VEHICLES[
			( index + direction + PLAYER_VEHICLES.length ) % PLAYER_VEHICLES.length
		];
		if ( next ) this._callbacks.onVehicleChange?.( next.id );
	}

	/**
	 * @param {import('./trackMeta.js').TrackMeta[]} tracks
	 */
	setTracks( tracks ) {
		this._tracks = Array.isArray( tracks ) ? tracks : [];
	}

	/**
	 * @param {{
	 *   settings: ReturnType<import('../../settings/PlayerPreferences.js').PlayerPreferences['getHudSettings']>,
	 *   selectedTrackId: string,
	 *   activeGameMode: { mode: string, raceLaps: number, sprint?: boolean, locked?: boolean },
	 *   activeBots: { opponents: number, difficulty: string, locked?: boolean },
	 *   botStatus?: { text: string, error?: boolean },
	 *   stats?: {
	 *     pbSolo: number | null,
	 *     bestRacePos: number | null,
	 *     raceMedals?: ReturnType<typeof emptyRaceMedals> | null,
	 *   },
	 * }} state
	 */
	sync( state ) {
		const track = this._tracks.find( ( candidate ) => candidate.id === state.selectedTrackId ) ?? null;
		this._selectedTrackId = state.selectedTrackId;
		const sprint = state.activeGameMode.sprint === true;

		const nameEl = this.root.querySelector( '[data-testid="lobby-setup-track-name"]' );
		if ( nameEl ) nameEl.textContent = track?.name ?? state.selectedTrackId;
		const typeEl = this.root.querySelector( '[data-testid="lobby-setup-track-type"]' );
		if ( typeEl ) {
			typeEl.textContent = sprint ? 'SPRINT' : 'LOOP';
			typeEl.classList.toggle( 'lobby-badge--sprint', sprint );
		}
		if ( this._thumb && track ) renderTrackThumbnail( this._thumb, track );

		this._lapsControl.setValue( String( state.activeGameMode.raceLaps ) );
		this._lapsControl.setDisabled(
			Boolean( state.activeGameMode.locked ) || sprint,
			sprint
				? 'Sprint track — one run to the finish line'
				: ( state.activeGameMode.locked ? 'Controlled by URL in test mode' : '' ),
		);
		this._opponentsControl.setValue( String( state.activeBots.opponents ) );
		this._opponentsControl.setDisabled(
			Boolean( state.activeBots.locked ),
			state.activeBots.locked ? 'Controlled by URL in test mode' : '',
		);
		this._difficultyControl.setValue( state.activeBots.difficulty );
		this._difficultyControl.setDisabled(
			Boolean( state.activeBots.locked ),
			state.activeBots.locked ? 'Controlled by URL in test mode' : '',
		);

		const botStatus = /** @type {HTMLElement | null} */ (
			this.root.querySelector( '[data-testid="lobby-bot-status"]' )
		);
		if ( botStatus ) {
			botStatus.textContent = state.botStatus?.text ?? '';
			botStatus.classList.toggle( 'is-error', Boolean( state.botStatus?.error ) );
			botStatus.classList.toggle( 'is-visible', Boolean( state.botStatus?.text ) );
		}

		this._vehicleId = state.settings.playerVehicle;
		const vehicleIndex = PLAYER_VEHICLES.findIndex(
			( vehicle ) => vehicle.id === state.settings.playerVehicle,
		);
		const vehicle = PLAYER_VEHICLES[ vehicleIndex ] ?? null;
		const vehicleEl = this.root.querySelector( '[data-testid="lobby-vehicle-name"]' );
		if ( vehicleEl ) vehicleEl.textContent = vehicle?.label ?? state.settings.playerVehicle;
		const positionEl = this.root.querySelector( '[data-testid="lobby-vehicle-position-summary"]' );
		if ( positionEl ) positionEl.textContent = `${ Math.max( 0, vehicleIndex ) + 1 }/${ PLAYER_VEHICLES.length }`;
		const previewEl = /** @type {HTMLImageElement | null} */ (
			this.root.querySelector( '[data-testid="lobby-vehicle-preview"]' )
		);
		if ( previewEl && vehicle ) {
			previewEl.src = new URL( vehicle.previewSrc, document.baseURI ).href;
			previewEl.alt = `${ vehicle.label } preview`;
		}

		const pbEl = this.root.querySelector( '[data-testid="lobby-pb-solo"]' );
		if ( pbEl ) pbEl.textContent = formatLobbyTime( state.stats?.pbSolo );
		const posEl = this.root.querySelector( '[data-testid="lobby-best-position"]' );
		if ( posEl ) {
			posEl.textContent = Number.isInteger( state.stats?.bestRacePos )
				? `P${ state.stats?.bestRacePos }`
				: '—';
		}
		this._syncGoals( state.selectedTrackId, state.stats?.pbSolo, state.stats?.raceMedals ?? null );
	}

	/**
	 * @param {string} trackId
	 * @param {number | null | undefined} pbSolo
	 * @param {ReturnType<typeof emptyRaceMedals> | null} raceMedals
	 */
	_syncGoals( trackId, pbSolo, raceMedals ) {
		const targets = getTrackTargets( trackId );
		const soloEarned = medalForTime( pbSolo, targets );
		const soloRank = medalRank( soloEarned );
		const soloNext = targets && soloEarned !== 'author'
			? MEDAL_ORDER[ soloRank + 1 ] ?? 'bronze'
			: null;
		for ( const id of MEDAL_ORDER ) {
			this._setMedalState(
				'solo',
				id,
				medalRank( /** @type {import('../../TrackMedals.js').MedalId} */ ( id ) ) <= soloRank,
				soloNext === id,
			);
		}

		const soloGoal = this.root.querySelector( '[data-testid="goal-solo-next"]' );
		if ( soloGoal ) {
			if ( ! targets ) {
				soloGoal.textContent = 'SOLO — NO MEDAL TARGETS';
			} else if ( soloEarned === 'author' ) {
				soloGoal.textContent = 'SOLO — ALL MEDALS EARNED ✓';
			} else {
				const nextId = /** @type {string} */ ( soloNext );
				soloGoal.textContent =
					`SOLO — NEXT: Beat ${ targets[ nextId ].toFixed( 1 ) }s for ${ nextId.toUpperCase() }`;
			}
		}
		const soloCount = this.root.querySelector( '[data-testid="goal-solo-count"]' );
		if ( soloCount ) {
			soloCount.textContent = `${ targets ? soloRank + 1 : 0 }/${ MEDAL_ORDER.length }`;
		}

		const wins = raceMedals?.wins ?? emptyRaceMedals().wins;
		const raceNext = raceMedals
			? RACE_MEDAL_ORDER.find( ( difficulty ) => wins[ difficulty ] !== true ) ?? null
			: null;
		for ( const difficulty of RACE_MEDAL_ORDER ) {
			this._setMedalState( 'race', difficulty, wins[ difficulty ] === true, raceNext === difficulty );
		}
		const raceGoal = this.root.querySelector( '[data-testid="goal-race-next"]' );
		if ( raceGoal ) {
			if ( ! raceMedals ) {
				raceGoal.textContent = 'RACE — NO WIN TARGETS';
			} else {
				raceGoal.textContent = raceNext
					? `RACE — NEXT: Win on ${ raceNext.toUpperCase() }`
					: 'RACE — ALL WINS ✓';
			}
		}
		const raceCount = this.root.querySelector( '[data-testid="goal-race-count"]' );
		if ( raceCount ) {
			const earnedCount = RACE_MEDAL_ORDER.filter(
				( difficulty ) => wins[ difficulty ] === true,
			).length;
			raceCount.textContent = `${ raceMedals ? earnedCount : 0 }/${ RACE_MEDAL_ORDER.length }`;
		}
	}

	/**
	 * @param {'solo' | 'race'} family
	 * @param {string} id
	 * @param {boolean} earned
	 * @param {boolean} [isNext]
	 */
	_setMedalState( family, id, earned, isNext = false ) {
		const badge = this.root.querySelector( `[data-testid="medal-badge-${ family }-${ id }"]` );
		if ( ! badge ) return;
		badge.classList.toggle( 'is-earned', earned );
		badge.classList.toggle( 'is-locked', ! earned );
		badge.classList.toggle( 'is-next', isNext );
		const state = earned ? 'earned' : ( isNext ? 'next target' : 'locked' );
		badge.setAttribute( 'aria-label', `${ id } medal ${ state }` );
	}
}
