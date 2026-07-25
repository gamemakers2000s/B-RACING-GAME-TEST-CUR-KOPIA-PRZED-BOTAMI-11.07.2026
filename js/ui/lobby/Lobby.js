import { readRaceMedals } from '../../RaceMedals.js';
import { formatLobbyModeLabel } from '../../app/RuntimeMode.js';
import { PLAYER_VEHICLES } from '../../settings/PlayerVehicles.js';
import { RaceSetupScreen } from './RaceSetupScreen.js';
import { TrackSelectScreen } from './TrackSelectScreen.js';
import { UI_ICONS } from './icons.js';
import { loadTrackMetaList } from './trackMeta.js';
import { VehiclePicker } from './VehiclePicker.js';
import { CampaignHubScreen } from '../campaign/CampaignHubScreen.js';

const ICON_MUTE_ON =
	'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">' +
	'<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/>' +
	'</svg>';
const ICON_MUTE_OFF =
	'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">' +
	'<path d="M3 9v6h4l5 5V4L7 9H3zm13.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4-2.7-2.7z"/>' +
	'</svg>';
const ICON_FULLSCREEN =
	'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">' +
	'<path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/>' +
	'</svg>';
const ICON_SETTINGS =
	'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">' +
	'<path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.03 7.03 0 0 0-1.63-.94l-.36-2.54A.5.5 0 0 0 13.9 2h-3.8a.5.5 0 0 0-.5.42l-.36 2.54c-.59.24-1.13.55-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.7 8.48a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94L2.82 14.72a.5.5 0 0 0-.12.64l1.92 3.32c.14.24.43.34.68.22l2.39-.96c.5.39 1.04.7 1.63.94l.36 2.54c.05.24.26.42.5.42h3.8c.24 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.55 1.63-.94l2.39.96c.25.12.54.02.68-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/>' +
	'</svg>';

const TABS = [ 'race', 'garage', 'tracks' ];

/**
 * Pre-race lobby overlay: desktop Pit Wall and compact tab shell. Game state
 * changes stay in GameApp through the existing callbacks.
 */
export class Lobby {

	/**
	 * @param {{
	 *   preferences: import('../../settings/PlayerPreferences.js').PlayerPreferences,
	 *   currentTrackId: string,
	 *   storageNamespace?: string,
	 *   callbacks?: {
	 *     onStartRace?: () => void,
	 *     onStartSolo?: () => void,
	 *     onQuickRace?: () => void,
 *     onCampaign?: () => void,
 *     getCampaignSlots?: () => any[],
 *     getCampaignArchive?: () => any[],
 *     createCampaign?: (slotId: number, difficulty: string) => Promise<any>,
 *     deleteCampaign?: (slotId: number) => void,
 *     retryCampaignArchive?: (slotId: number) => any,
 *     startCampaignRound?: (slotId: number) => any,
 *     launchCampaignRound?: (context: any) => void,
 *     deleteCampaignArchiveEntry?: (campaignId: string) => void,
	 *     onUseTrack?: (trackId: string) => void,
	 *     onRandomTrack?: () => void,
	 *     onGameModeChange?: (change: { mode?: string, raceLaps?: number }) => void,
	 *     onBotSettingsChange?: (change: { opponents?: number, difficulty?: string }) => void,
	 *     onVehicleChange?: (vehicleId: string) => void,
	 *     onResetSoloRecord?: () => void,
	 *     onResume?: () => void,
	 *     onOpenSettings?: () => void,
	 *     onToggleMute?: () => void,
	 *     onToggleFullscreen?: () => void,
	 *     getTrackStats?: (trackId: string) => { pbSolo: number | null, bestRacePos: number | null },
	 *   },
	 * }} options
	 */
	constructor( options ) {
		this._preferences = options.preferences;
		this._callbacks = options.callbacks ?? {};
		this._storageNamespace = options.storageNamespace ?? 'racing.';
		this._currentTrackId = options.currentTrackId || 'default';
		this._resumable = false;
		this._tracks = [];
		this._state = null;
		this._screen = 'setup';
		this._activeTab = 'race';
		this._compactMedia = window.matchMedia( '(max-width: 1023px)' );

		const root = document.createElement( 'div' );
		root.id = 'lobby';
		root.className = 'lobby';
		root.setAttribute( 'data-testid', 'lobby' );
		root.hidden = true;
		root.innerHTML =
			'<div class="lobby__backdrop"></div>' +
			'<div class="lobby__frame">' +
				'<header class="lobby__topbar" role="banner">' +
					'<span class="lobby__brand"><i>B</i><b>Racing</b></span>' +
					'<ul class="lobby__status" data-testid="lobby-status">' +
						`<li class="lobby__chip lobby__chip--track">${ UI_ICONS.pin }<span>Track <b data-testid="lobby-status-track">—</b></span></li>` +
						`<li class="lobby__chip lobby__chip--mode">${ UI_ICONS.flag }<span>Mode <b data-testid="lobby-status-mode">—</b></span></li>` +
						'<li class="lobby__chip lobby__chip--vehicle">' +
							'<button type="button" class="lobby__vehicle-chip" data-testid="lobby-status-vehicle" aria-label="Change vehicle">' +
								'<img width="36" height="36" alt="" decoding="async">' +
								'<span>Vehicle <b data-testid="lobby-status-vehicle-name">—</b></span>' +
								UI_ICONS.chevronDown +
							'</button>' +
						'</li>' +
						'<li class="lobby__chip lobby__chip--rank" data-testid="lobby-status-rank" aria-disabled="true" aria-describedby="lobby-rank-help">' +
							`${ UI_ICONS.trophy }<span>Global rank <b>Coming soon</b></span>` +
							'<span class="ui-sr-only" id="lobby-rank-help">Global rankings are not available yet.</span>' +
						'</li>' +
						`<li class="lobby__chip lobby__chip--last">${ UI_ICONS.timer }<span>Last race <b data-testid="lobby-status-last">—</b></span></li>` +
					'</ul>' +
				'</header>' +
				'<div class="lobby-tabs" data-testid="lobby-tabs" role="tablist" aria-label="Lobby sections">' +
					'<button type="button" id="lobby-tab-race" role="tab" aria-selected="true" aria-controls="lobby-panel-race" data-tab="race" data-testid="lobby-tab-race">Race</button>' +
					'<button type="button" id="lobby-tab-garage" role="tab" aria-selected="false" aria-controls="lobby-panel-garage" data-tab="garage" data-testid="lobby-tab-garage" tabindex="-1">Garage</button>' +
					'<button type="button" id="lobby-tab-tracks" role="tab" aria-selected="false" aria-controls="lobby-panel-tracks" data-tab="tracks" data-testid="lobby-tab-tracks" tabindex="-1">Tracks</button>' +
				'</div>' +
				'<div class="lobby__body" data-testid="lobby-body"></div>' +
				'<footer class="lobby__bottombar">' +
					'<button type="button" class="lobby-btn lobby-btn--ghost lobby__resume" data-testid="lobby-resume">← Resume</button>' +
					'<span class="lobby__tip">Choose a track, tune the grid, then race.</span>' +
					'<div class="lobby__actions">' +
						'<button type="button" class="lobby-btn lobby-btn--icon" data-testid="lobby-settings" aria-label="Settings">' + ICON_SETTINGS + '<span>Settings</span></button>' +
						'<button type="button" class="lobby-btn lobby-btn--icon" data-testid="lobby-fullscreen" aria-label="Toggle fullscreen">' + ICON_FULLSCREEN + '<span>Fullscreen</span></button>' +
						'<button type="button" class="lobby-btn lobby-btn--icon" data-testid="lobby-mute" aria-label="Toggle mute" aria-pressed="false">' + ICON_MUTE_ON + '<span>Mute</span></button>' +
					'</div>' +
				'</footer>' +
			'</div>';

		this.setupScreen = new RaceSetupScreen( {
			onStartRace: () => this._callbacks.onStartRace?.(),
			onStartSolo: () => this._callbacks.onStartSolo?.(),
			onQuickRace: () => this._callbacks.onQuickRace?.(),
			onCampaign: () => this.showScreen( 'campaign' ),
			onOpenTrackSelect: () => this.showScreen( 'tracks' ),
			onOpenVehiclePicker: ( opener ) => this.openVehiclePicker( opener ),
			onGameModeChange: ( change ) => this._callbacks.onGameModeChange?.( change ),
			onBotSettingsChange: ( change ) => this._callbacks.onBotSettingsChange?.( change ),
			onVehicleChange: ( id ) => this._callbacks.onVehicleChange?.( id ),
		} );
		this.trackScreen = new TrackSelectScreen( {
			onUseTrack: ( id ) => this._callbacks.onUseTrack?.( id ),
			onRandomTrack: () => this._callbacks.onRandomTrack?.(),
			onBack: () => this.showScreen( 'setup' ),
		} );
		this.trackScreen.setStatsProvider( ( id ) => this._statsFor( id ) );
		this.campaignScreen = new CampaignHubScreen( {
			getSlots: () => this._callbacks.getCampaignSlots?.() ?? [],
			getArchive: () => this._callbacks.getCampaignArchive?.() ?? [],
			createCampaign: ( slotId, difficulty ) => this._callbacks.createCampaign?.( slotId, difficulty ),
			deleteCampaign: ( slotId ) => this._callbacks.deleteCampaign?.( slotId ),
			retryArchive: ( slotId ) => this._callbacks.retryCampaignArchive?.( slotId ),
			startRound: ( slotId ) => this._callbacks.startCampaignRound?.( slotId ),
			launchRound: ( context ) => this._callbacks.launchCampaignRound?.( context ),
			deleteArchiveEntry: ( campaignId ) => this._callbacks.deleteCampaignArchiveEntry?.( campaignId ),
			onExit: () => this.showScreen( 'setup' ),
		} );
		this.vehiclePicker = new VehiclePicker( {
			onVehicleChange: ( id ) => this._callbacks.onVehicleChange?.( id ),
			onResetSoloRecord: () => this._callbacks.onResetSoloRecord?.(),
			onRequestClose: () => this.closeVehiclePicker(),
		} );
		this.setupScreen.root.setAttribute( 'role', 'tabpanel' );
		this.setupScreen.root.setAttribute( 'aria-labelledby', 'lobby-tab-race' );
		this.trackScreen.root.setAttribute( 'role', 'tabpanel' );
		this.trackScreen.root.setAttribute( 'aria-labelledby', 'lobby-tab-tracks' );

		root.querySelector( '.lobby__body' )?.append(
			this.setupScreen.root,
			this.vehiclePicker.root,
			this.trackScreen.root,
			this.campaignScreen.root,
		);

		root.querySelector( '[data-testid="lobby-status-vehicle"]' )?.addEventListener( 'click', ( event ) => {
			this.openVehiclePicker( /** @type {HTMLElement} */ ( event.currentTarget ) );
		} );
		root.querySelector( '.lobby-tabs' )?.addEventListener( 'click', ( event ) => {
			const tab = /** @type {HTMLElement} */ ( event.target ).closest( '[role="tab"]' );
			const id = tab?.getAttribute( 'data-tab' );
			if ( id && TABS.includes( id ) ) this._activateTab( /** @type {'race' | 'garage' | 'tracks'} */ ( id ) );
		} );
		root.querySelector( '.lobby-tabs' )?.addEventListener( 'keydown', ( event ) => this._onTabKeyDown( event ) );
		root.querySelector( '[data-testid="lobby-resume"]' )?.addEventListener( 'click', () => {
			if ( this._resumable ) this._callbacks.onResume?.();
		} );
		root.querySelector( '[data-testid="lobby-settings"]' )?.addEventListener( 'click', () => {
			this.closeVehiclePicker();
			this._callbacks.onOpenSettings?.();
		} );
		root.querySelector( '[data-testid="lobby-fullscreen"]' )?.addEventListener(
			'click',
			() => this._callbacks.onToggleFullscreen?.(),
		);
		root.querySelector( '[data-testid="lobby-mute"]' )?.addEventListener(
			'click',
			() => this._callbacks.onToggleMute?.(),
		);

		this._onKeyDown = ( event ) => {
			if ( event.key !== 'Escape' || ! this.isOpen() ) return;
			event.preventDefault();
			event.stopPropagation();
			if ( this.vehiclePicker.isModalOpen() ) {
				this.closeVehiclePicker();
			} else if ( ! this.campaignScreen.root.hidden ) {
				if ( ! this.campaignScreen.handleEscape() ) this.showScreen( 'setup' );
			} else if ( this._compactMedia.matches && this._activeTab !== 'race' ) {
				this._activateTab( 'race', true );
			} else if ( ! this.trackScreen.root.hidden ) {
				this.showScreen( 'setup' );
			} else if ( this._resumable ) {
				this._callbacks.onResume?.();
			}
		};
		this._onFullscreenChange = () => this._syncFullscreen();
		this._onCompactChange = () => this._syncLayoutMode();

		this.root = root;
		document.body.appendChild( root );
		document.addEventListener( 'fullscreenchange', this._onFullscreenChange );
		window.addEventListener( 'keydown', this._onKeyDown, true );
		this._compactMedia.addEventListener( 'change', this._onCompactChange );
		this._unsub = this._preferences.subscribeSettings( () => this.sync() );
		this._syncLayoutMode();
	}

	isOpen() {
		return Boolean( this.root && ! this.root.hidden );
	}

	/**
	 * @param {{ resumable?: boolean }} [options]
	 */
	open( options = {} ) {
		this._resumable = Boolean( options.resumable );
		this.root.hidden = false;
		document.body.classList.add( 'lobby-open' );
		this._activateTab( 'race' );
		this._syncMute();
		this._syncFullscreen();
		this._syncResume();
		this._loadTracks();
		this.sync();
	}

	close() {
		this.closeVehiclePicker();
		this.root.hidden = true;
		document.body.classList.remove( 'lobby-open' );
	}

	/**
	 * @param {'setup' | 'tracks' | 'campaign'} screen
	 */
	showScreen( screen ) {
		if ( screen === 'campaign' ) {
			this._screen = 'campaign';
			this._activeTab = 'race';
			this.root?.setAttribute( 'data-active-tab', 'campaign' );
			this.setupScreen.root.hidden = true;
			this.trackScreen.root.hidden = true;
			this.vehiclePicker.hide();
			this.campaignScreen.open();
			return;
		}
		if ( screen === 'tracks' ) {
			this._activateTab( 'tracks' );
			return;
		}
		this._activateTab( 'race' );
	}

	openCampaign( options = {} ) {
		this._screen = 'campaign';
		this.setupScreen.root.hidden = true;
		this.trackScreen.root.hidden = true;
		this.vehiclePicker.hide();
		this.root?.setAttribute( 'data-active-tab', 'campaign' );
		this.campaignScreen.open( options );
	}

	/**
	 * @param {HTMLElement | null} [opener]
	 */
	openVehiclePicker( opener = null ) {
		if ( this._compactMedia.matches ) {
			this._activateTab( 'garage' );
		} else {
			this.vehiclePicker.openModal( opener );
		}
	}

	closeVehiclePicker() {
		if ( this.vehiclePicker.isModalOpen() ) this.vehiclePicker.hide();
	}

	/**
	 * @param {{
	 *   currentTrackId?: string,
	 *   activeGameMode: { mode: string, raceLaps: number, sprint?: boolean, locked?: boolean },
	 *   activeBots: { opponents: number, difficulty: string, locked?: boolean },
	 *   botStatus?: { text: string, error?: boolean },
	 * }} state
	 */
	setState( state ) {
		if ( typeof state.currentTrackId === 'string' && state.currentTrackId ) {
			this._currentTrackId = state.currentTrackId;
		}
		this._state = state;
		this.sync();
	}

	sync() {
		if ( ! this._state ) return;
		const settings = this._preferences.getHudSettings();
		const track = this._tracks.find( ( candidate ) => candidate.id === this._currentTrackId );
		const setChip = ( testId, value ) => {
			const element = this.root.querySelector( `[data-testid="${ testId }"]` );
			if ( element ) element.textContent = value;
		};
		setChip( 'lobby-status-track', track?.name ?? this._currentTrackId );
		// The chip mirrors what the primary CTA will launch (race setup with the
		// selected difficulty), not the persisted mode from a previous session.
		setChip(
			'lobby-status-mode',
			formatLobbyModeLabel( 'race', this._state.activeBots.difficulty ),
		);
		setChip(
			'lobby-status-last',
			Number.isInteger( settings.lastRacePosition ) ? `P${ settings.lastRacePosition }` : '—',
		);

		const vehicle = PLAYER_VEHICLES.find( ( option ) => option.id === settings.playerVehicle );
		setChip( 'lobby-status-vehicle-name', vehicle?.label ?? settings.playerVehicle );
		const chipImage = /** @type {HTMLImageElement | null} */ (
			this.root.querySelector( '[data-testid="lobby-status-vehicle"] img' )
		);
		if ( chipImage && vehicle ) {
			chipImage.src = new URL( vehicle.previewSrc, document.baseURI ).href;
			chipImage.alt = `${ vehicle.label } preview`;
		}
		this.vehiclePicker.sync( settings.playerVehicle );

		if ( ! this.root.hidden ) {
			this.setupScreen.setTracks( this._tracks );
			this.setupScreen.sync( {
				settings,
				selectedTrackId: this._currentTrackId,
				activeGameMode: this._state.activeGameMode,
				activeBots: this._state.activeBots,
				botStatus: this._state.botStatus,
				stats: this._statsFor( this._currentTrackId ),
			} );
			if ( ! this.trackScreen.root.hidden ) this.trackScreen.refreshStats();
			this._syncMute();
			this._syncResume();
		}
	}

	getTracks() {
		return this._tracks;
	}

	destroy() {
		document.removeEventListener( 'fullscreenchange', this._onFullscreenChange );
		window.removeEventListener( 'keydown', this._onKeyDown, true );
		this._compactMedia.removeEventListener( 'change', this._onCompactChange );
		this._unsub?.();
		this._unsub = null;
		this.vehiclePicker.destroy();
		this.campaignScreen.destroy();
		document.body.classList.remove( 'lobby-open' );
		this.root?.remove();
		this.root = null;
	}

	async _loadTracks() {
		const metas = await loadTrackMetaList( this._currentTrackId );
		if ( ! this.root ) return;
		this._tracks = metas;
		this.setupScreen.setTracks( metas );
		this.trackScreen.setTracks( metas, this._currentTrackId );
		this.sync();
	}

	/**
	 * @param {string | null} trackId
	 */
	_statsFor( trackId ) {
		if ( ! trackId || typeof this._callbacks.getTrackStats !== 'function' ) {
			return { pbSolo: null, bestRacePos: null, raceMedals: null };
		}
		return {
			...this._callbacks.getTrackStats( trackId ),
			raceMedals: readRaceMedals( trackId, {
				storageNamespace: this._storageNamespace,
			} ),
		};
	}

	/**
	 * @param {'race' | 'garage' | 'tracks'} tab
	 * @param {boolean} [focus]
	 */
	_activateTab( tab, focus = false ) {
		this._activeTab = tab;
		this._screen = tab === 'tracks' ? 'tracks' : 'setup';
		this.root?.setAttribute( 'data-active-tab', tab );
		this.setupScreen.root.hidden = tab !== 'race';
		this.trackScreen.root.hidden = tab !== 'tracks';
		this.campaignScreen.close();
		if ( tab === 'garage' ) this.vehiclePicker.showInline();
		else if ( ! this.vehiclePicker.isModalOpen() ) this.vehiclePicker.hide();
		if ( tab === 'tracks' ) {
			this.trackScreen.setTracks( this._tracks, this._currentTrackId );
			this.trackScreen.refreshStats();
		}
		for ( const element of this.root?.querySelectorAll( '[role="tab"]' ) ?? [] ) {
			const selected = element.getAttribute( 'data-tab' ) === tab;
			element.setAttribute( 'aria-selected', String( selected ) );
			/** @type {HTMLElement} */ ( element ).tabIndex = selected ? 0 : -1;
		}
		if ( focus ) {
			/** @type {HTMLElement | null} */ (
				this.root?.querySelector( `[role="tab"][data-tab="${ tab }"]` )
			)?.focus();
		}
	}

	_syncLayoutMode() {
		const compact = this._compactMedia.matches;
		this.root?.setAttribute( 'data-compact', String( compact ) );
		if ( this._screen === 'campaign' ) return;
		if ( compact ) {
			if ( this.vehiclePicker.isModalOpen() ) this.vehiclePicker.hide();
			this._activateTab( this._screen === 'tracks' ? 'tracks' : 'race' );
		} else {
			if ( this._activeTab === 'garage' ) this._activeTab = 'race';
			this._activateTab( this._screen === 'tracks' ? 'tracks' : 'race' );
		}
	}

	/**
	 * @param {KeyboardEvent} event
	 */
	_onTabKeyDown( event ) {
		if ( ! [ 'ArrowLeft', 'ArrowRight', 'Home', 'End' ].includes( event.key ) ) return;
		event.preventDefault();
		const focusedTab = /** @type {HTMLElement} */ ( event.target ).getAttribute( 'data-tab' );
		const focusedIndex = focusedTab ? TABS.indexOf( focusedTab ) : -1;
		const current = focusedIndex >= 0 ? focusedIndex : TABS.indexOf( this._activeTab );
		let next = current;
		if ( event.key === 'ArrowLeft' ) next = ( current - 1 + TABS.length ) % TABS.length;
		else if ( event.key === 'ArrowRight' ) next = ( current + 1 ) % TABS.length;
		else if ( event.key === 'Home' ) next = 0;
		else if ( event.key === 'End' ) next = TABS.length - 1;
		this._activateTab( /** @type {'race' | 'garage' | 'tracks'} */ ( TABS[ next ] ), true );
	}

	_syncMute() {
		const button = /** @type {HTMLButtonElement | null} */ (
			this.root?.querySelector( '[data-testid="lobby-mute"]' )
		);
		if ( ! button ) return;
		const muted = this._preferences.getAudioMuted();
		button.setAttribute( 'aria-pressed', String( muted ) );
		button.classList.toggle( 'is-active', muted );
		button.innerHTML = ( muted ? ICON_MUTE_OFF : ICON_MUTE_ON ) + `<span>${ muted ? 'Muted' : 'Mute' }</span>`;
	}

	_syncFullscreen() {
		const button = this.root?.querySelector( '[data-testid="lobby-fullscreen"]' );
		if ( button ) button.classList.toggle( 'is-active', Boolean( document.fullscreenElement ) );
	}

	_syncResume() {
		const button = /** @type {HTMLButtonElement | null} */ (
			this.root?.querySelector( '[data-testid="lobby-resume"]' )
		);
		if ( button ) button.hidden = ! this._resumable;
	}
}
