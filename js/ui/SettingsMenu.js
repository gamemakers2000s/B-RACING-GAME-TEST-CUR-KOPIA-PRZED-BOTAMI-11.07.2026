import { FOREST_TREES } from '../settings/ForestTrees.js';
import { GRAPHICS_QUALITY } from '../settings/GraphicsQuality.js';
import { SPEED_UNITS, getSpeedUnitLabel } from './SpeedUnits.js';

/**
 * @param {{ id: string, label: string }[]} items
 * @returns {string}
 */
function optionsFromCatalog( items ) {
	return items.map( ( v ) => `<option value="${ v.id }">${ v.label }</option>` ).join( '' );
}

/**
 * In-game settings panel (tabbed graphics / audio / HUD / practice prefs).
 * Race setup (mode, laps, track, opponents, difficulty) and vehicle selection
 * live in the lobby — see js/ui/lobby/.
 */
export class SettingsMenu {

	/**
	 * @param {{
	 *   preferences: import('../settings/PlayerPreferences.js').PlayerPreferences,
	 *   showPerfDetailsOption?: boolean,
	 * }} options
	 */
	constructor( options ) {
		this.preferences = options.preferences;
		this._showPerfDetailsOption = Boolean( options.showPerfDetailsOption );
		/** @type {string} */
		this._activeTab = 'graphics';
		/** @type {string[]} */
		this._tabIds = [];
		/** @type {HTMLElement | null} */
		this.root = null;
		/** @type {HTMLButtonElement | null} */
		this.openBtn = null;
		/** @type {HTMLElement | null} */
		this.panel = null;
		/** @type {(() => void) | null} */
		this._unsub = null;
		this._onKeyDown = ( e ) => {
			if ( e.key === 'Escape' && this.isOpen() ) {
				e.preventDefault();
				this.close();
			}
		};
		this._createDom();
		this._unsub = this.preferences.subscribeSettings( () => this._syncToggles() );
		this._syncToggles();
	}

	isOpen() {
		return Boolean( this.root?.classList.contains( 'is-open' ) );
	}

	open() {
		this._setActiveTab( 'graphics' );
		this.root?.classList.add( 'is-open' );
		this.openBtn?.setAttribute( 'aria-expanded', 'true' );
	}

	close() {
		this.root?.classList.remove( 'is-open' );
		this.openBtn?.setAttribute( 'aria-expanded', 'false' );
	}

	toggle() {
		if ( this.isOpen() ) this.close();
		else this.open();
	}

	destroy() {
		window.removeEventListener( 'keydown', this._onKeyDown );
		this._unsub?.();
		this._unsub = null;
		this.root?.remove();
		this.root = null;
		this.openBtn = null;
		this.panel = null;
		this.preferences = /** @type {any} */ ( null );
	}

	/**
	 * @param {{ id: string, label: string }} opts
	 * @returns {string}
	 */
	_tabButton( opts ) {
		return (
			`<button type="button" class="settings-menu__tab" role="tab" ` +
				`id="settings-tab-${ opts.id }" data-tab="${ opts.id }" ` +
				`data-testid="settings-tab-${ opts.id }" ` +
				`aria-controls="settings-panel-${ opts.id }" aria-selected="false" tabindex="-1">` +
				opts.label +
			'</button>'
		);
	}

	/**
	 * @param {string} id
	 * @param {string} html
	 * @returns {string}
	 */
	_tabPanel( id, html ) {
		return (
			`<div class="settings-menu__tab-panel" role="tabpanel" ` +
				`id="settings-panel-${ id }" data-tab="${ id }" ` +
				`data-testid="settings-panel-${ id }" ` +
				`aria-labelledby="settings-tab-${ id }" hidden>` +
				html +
			'</div>'
		);
	}

	/**
	 * @param {{ setting: string, testId: string, label: string, optionsHtml: string }} opts
	 * @returns {string}
	 */
	_rowSelect( opts ) {
		return (
			'<label class="settings-menu__row">' +
				`<span>${ opts.label }</span>` +
				`<select data-setting="${ opts.setting }" data-testid="${ opts.testId }" class="settings-menu__select">` +
					opts.optionsHtml +
				'</select>' +
			'</label>'
		);
	}

	/**
	 * @param {{ setting: string, testId: string, label: string }} opts
	 * @returns {string}
	 */
	_rowCheckbox( opts ) {
		return (
			'<label class="settings-menu__row">' +
				`<span>${ opts.label }</span>` +
				`<input type="checkbox" data-setting="${ opts.setting }" data-testid="${ opts.testId }" />` +
			'</label>'
		);
	}

	/**
	 * @param {{ setting: string, testId: string, label: string, min: string, max: string, step: string }} opts
	 * @returns {string}
	 */
	_rowRange( opts ) {
		return (
			'<label class="settings-menu__row">' +
				`<span>${ opts.label }</span>` +
				`<input type="range" min="${ opts.min }" max="${ opts.max }" step="${ opts.step }" ` +
					`data-setting="${ opts.setting }" data-testid="${ opts.testId }" class="settings-menu__range" />` +
			'</label>'
		);
	}

	/**
	 * @param {string} id
	 */
	_setActiveTab( id ) {
		if ( ! this.root || ! this._tabIds.includes( id ) ) return;
		this._activeTab = id;
		for ( const el of this.root.querySelectorAll( '.settings-menu__tab' ) ) {
			const btn = /** @type {HTMLButtonElement} */ ( el );
			const tabId = btn.getAttribute( 'data-tab' );
			const active = tabId === id;
			btn.classList.toggle( 'is-active', active );
			btn.setAttribute( 'aria-selected', active ? 'true' : 'false' );
			btn.tabIndex = active ? 0 : -1;
		}
		for ( const el of this.root.querySelectorAll( '.settings-menu__tab-panel' ) ) {
			const panel = /** @type {HTMLElement} */ ( el );
			const tabId = panel.getAttribute( 'data-tab' );
			const active = tabId === id;
			panel.classList.toggle( 'is-active', active );
			panel.hidden = ! active;
		}
	}

	_createDom() {
		document.getElementById( 'settings-menu' )?.remove();
		document.getElementById( 'settings-open' )?.remove();

		const openBtn = document.createElement( 'button' );
		openBtn.type = 'button';
		openBtn.id = 'settings-open';
		openBtn.className = 'settings-open';
		openBtn.setAttribute( 'aria-label', 'Settings' );
		openBtn.setAttribute( 'aria-expanded', 'false' );
		openBtn.setAttribute( 'aria-controls', 'settings-menu' );
		openBtn.setAttribute( 'data-testid', 'settings-open' );
		openBtn.innerHTML =
			'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">' +
			'<path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.03 7.03 0 0 0-1.63-.94l-.36-2.54A.5.5 0 0 0 13.9 2h-3.8a.5.5 0 0 0-.5.42l-.36 2.54c-.59.24-1.13.55-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.7 8.48a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94L2.82 14.72a.5.5 0 0 0-.12.64l1.92 3.32c.14.24.43.34.68.22l2.39-.96c.5.39 1.04.7 1.63.94l.36 2.54c.05.24.26.42.5.42h3.8c.24 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.55 1.63-.94l2.39.96c.25.12.54.02.68-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/>' +
			'</svg>';
		openBtn.addEventListener( 'click', () => this.toggle() );

		const forestOptions = optionsFromCatalog( FOREST_TREES );
		const qualityOptions = optionsFromCatalog( GRAPHICS_QUALITY );
		const speedUnitOptions = [
			`<option value="${ SPEED_UNITS.KMH }">${ getSpeedUnitLabel( SPEED_UNITS.KMH ) }</option>`,
			`<option value="${ SPEED_UNITS.MPH }">${ getSpeedUnitLabel( SPEED_UNITS.MPH ) }</option>`,
		].join( '' );
		const practiceLeadOptions = [ '0.5', '0.6', '0.7', '0.8', '0.9', '1' ]
			.map( ( v ) => `<option value="${ v }">${ Number( v ).toFixed( 1 ) } s</option>` )
			.join( '' );

		/** @type {{ id: string, label: string }[]} */
		const tabs = [
			{ id: 'graphics', label: 'Graphics' },
			{ id: 'audio', label: 'Audio' },
			{ id: 'hud', label: 'HUD' },
			{ id: 'practice', label: 'Practice' },
		];
		if ( this._showPerfDetailsOption ) {
			tabs.push( { id: 'debug', label: 'Debug' } );
		}
		this._tabIds = tabs.map( ( t ) => t.id );

		const root = document.createElement( 'div' );
		root.id = 'settings-menu';
		root.className = 'settings-menu';
		root.setAttribute( 'data-testid', 'settings-menu' );
		root.innerHTML =
			'<div class="settings-menu__backdrop" data-testid="settings-backdrop"></div>' +
			'<div class="settings-menu__panel ui-panel" role="dialog" aria-label="Settings">' +
				'<div class="settings-menu__header">' +
					'<span class="settings-menu__title">Settings</span>' +
					'<button type="button" class="settings-menu__close" aria-label="Close settings" data-testid="settings-close">×</button>' +
				'</div>' +
				'<div class="settings-menu__tabs" role="tablist" aria-label="Settings categories">' +
					tabs.map( ( t ) => this._tabButton( t ) ).join( '' ) +
				'</div>' +
				'<div class="settings-menu__body">' +
					this._tabPanel( 'graphics',
						this._rowSelect( {
							setting: 'graphicsQuality',
							testId: 'settings-graphics-quality',
							label: 'Graphics',
							optionsHtml: qualityOptions,
						} ) +
						this._rowCheckbox( {
							setting: 'reduceResolution',
							testId: 'settings-reduce-resolution',
							label: 'Lower resolution',
						} ) +
						this._rowCheckbox( {
							setting: 'tireMarksEnabled',
							testId: 'settings-tire-marks',
							label: 'Tire marks',
						} ) +
						this._rowCheckbox( {
							setting: 'smokeVfxEnabled',
							testId: 'settings-smoke-vfx',
							label: 'Drift smoke',
						} ) +
						this._rowSelect( {
							setting: 'forestTrees',
							testId: 'settings-forest-trees',
							label: 'Forest trees',
							optionsHtml: forestOptions,
						} ),
					) +
					this._tabPanel( 'audio',
						this._rowCheckbox( {
							setting: 'audioMuted',
							testId: 'settings-audio-muted',
							label: 'Mute',
						} ) +
						this._rowRange( {
							setting: 'masterVolume',
							testId: 'settings-master-volume',
							label: 'Master volume',
							min: '0',
							max: '1',
							step: '0.05',
						} ) +
						this._rowRange( {
							setting: 'sfxVolume',
							testId: 'settings-sfx-volume',
							label: 'SFX volume',
							min: '0',
							max: '1',
							step: '0.05',
						} ) +
						this._rowRange( {
							setting: 'engineVolume',
							testId: 'settings-engine-volume',
							label: 'Engine volume',
							min: '0',
							max: '1',
							step: '0.05',
						} ) +
						this._rowRange( {
							setting: 'botAudioVolume',
							testId: 'settings-bot-audio-volume',
							label: 'Bot sounds',
							min: '0',
							max: '1',
							step: '0.05',
						} ),
					) +
					this._tabPanel( 'hud',
						this._rowSelect( {
							setting: 'speedUnit',
							testId: 'settings-speed-unit',
							label: 'Speed unit',
							optionsHtml: speedUnitOptions,
						} ) +
						this._rowCheckbox( {
							setting: 'ghostEnabled',
							testId: 'settings-ghost',
							label: 'Ghost',
						} ) +
						this._rowCheckbox( {
							setting: 'splitToastsEnabled',
							testId: 'settings-split-toasts',
							label: 'Split time toasts',
						} ) +
						this._rowCheckbox( {
							setting: 'splitToastsDocked',
							testId: 'settings-dock-toasts',
							label: 'Dock toasts under lap timer',
						} ),
					) +
					this._tabPanel( 'practice',
						this._rowSelect( {
							setting: 'practiceResetLead',
							testId: 'settings-practice-reset-lead',
							label: 'R reset before finish',
							optionsHtml: practiceLeadOptions,
						} ) +
						this._rowCheckbox( {
							setting: 'practiceResetFxEnabled',
							testId: 'settings-practice-reset-fx',
							label: 'R reset flash',
						} ) +
						this._rowCheckbox( {
							setting: 'practiceResetCountdownEnabled',
							testId: 'settings-practice-reset-countdown',
							label: 'R reset countdown',
						} ),
					) +
					( this._showPerfDetailsOption
						? this._tabPanel( 'debug',
							this._rowCheckbox( {
								setting: 'perfDetailsEnabled',
								testId: 'settings-perf-details',
								label: 'Perf details',
							} ),
						)
						: '' ) +
				'</div>' +
			'</div>';

		root.querySelector( '.settings-menu__backdrop' )?.addEventListener( 'click', () => this.close() );
		root.querySelector( '.settings-menu__close' )?.addEventListener( 'click', () => this.close() );

		const tablist = root.querySelector( '.settings-menu__tabs' );
		tablist?.addEventListener( 'click', ( e ) => {
			const target = /** @type {HTMLElement} */ ( e.target );
			const btn = target.closest?.( '.settings-menu__tab' );
			if ( ! btn ) return;
			const id = btn.getAttribute( 'data-tab' );
			if ( id ) this._setActiveTab( id );
		} );
		tablist?.addEventListener( 'keydown', ( e ) => {
			if ( e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End' ) return;
			e.preventDefault();
			const idx = this._tabIds.indexOf( this._activeTab );
			if ( idx < 0 ) return;
			let next = idx;
			if ( e.key === 'ArrowLeft' ) next = ( idx - 1 + this._tabIds.length ) % this._tabIds.length;
			else if ( e.key === 'ArrowRight' ) next = ( idx + 1 ) % this._tabIds.length;
			else if ( e.key === 'Home' ) next = 0;
			else if ( e.key === 'End' ) next = this._tabIds.length - 1;
			const nextId = this._tabIds[ next ];
			this._setActiveTab( nextId );
			/** @type {HTMLElement | null} */ ( this.root?.querySelector( `.settings-menu__tab[data-tab="${ nextId }"]` ) )?.focus();
		} );

		for ( const input of root.querySelectorAll( 'input[data-setting]' ) ) {
			const el = /** @type {HTMLInputElement} */ ( input );
			const key = el.getAttribute( 'data-setting' );
			if ( el.type === 'range' ) {
				el.addEventListener( 'input', () => {
					const value = Number( el.value );
					if ( key === 'masterVolume' ) this.preferences.setMasterVolume( value );
					else if ( key === 'sfxVolume' ) this.preferences.setSfxVolume( value );
					else if ( key === 'engineVolume' ) this.preferences.setEngineVolume( value );
					else if ( key === 'botAudioVolume' ) this.preferences.setBotAudioVolume( value );
				} );
				continue;
			}
			el.addEventListener( 'change', () => {
				const on = el.checked;
				if ( key === 'ghostEnabled' ) this.preferences.setGhostEnabled( on );
				else if ( key === 'splitToastsEnabled' ) this.preferences.setSplitToastsEnabled( on );
				else if ( key === 'splitToastsDocked' ) this.preferences.setSplitToastsDocked( on );
				else if ( key === 'practiceResetFxEnabled' ) this.preferences.setPracticeResetFxEnabled( on );
				else if ( key === 'practiceResetCountdownEnabled' ) this.preferences.setPracticeResetCountdownEnabled( on );
				else if ( key === 'audioMuted' ) this.preferences.setAudioMuted( on );
				else if ( key === 'reduceResolution' ) this.preferences.setReduceResolution( on );
				else if ( key === 'tireMarksEnabled' ) this.preferences.setTireMarksEnabled( on );
				else if ( key === 'smokeVfxEnabled' ) this.preferences.setSmokeVfxEnabled( on );
				else if ( key === 'perfDetailsEnabled' ) this.preferences.setPerfDetailsEnabled( on );
			} );
		}

		const leadSelect = /** @type {HTMLSelectElement | null} */ (
			root.querySelector( 'select[data-setting="practiceResetLead"]' )
		);
		leadSelect?.addEventListener( 'change', () => {
			this.preferences.setPracticeResetLead( leadSelect.value );
		} );

		const forestSelect = /** @type {HTMLSelectElement | null} */ (
			root.querySelector( 'select[data-setting="forestTrees"]' )
		);
		forestSelect?.addEventListener( 'change', () => {
			this.preferences.setForestTrees( forestSelect.value );
		} );

		const qualitySelect = /** @type {HTMLSelectElement | null} */ (
			root.querySelector( 'select[data-setting="graphicsQuality"]' )
		);
		qualitySelect?.addEventListener( 'change', () => {
			this.preferences.setGraphicsQuality( qualitySelect.value );
		} );

		const speedUnitSelect = /** @type {HTMLSelectElement | null} */ (
			root.querySelector( 'select[data-setting="speedUnit"]' )
		);
		speedUnitSelect?.addEventListener( 'change', () => {
			this.preferences.setSpeedUnit( speedUnitSelect.value );
		} );

		document.body.appendChild( openBtn );
		document.body.appendChild( root );
		window.addEventListener( 'keydown', this._onKeyDown );

		this.openBtn = openBtn;
		this.root = root;
		this.panel = /** @type {HTMLElement | null} */ ( root.querySelector( '.settings-menu__panel' ) );
		this._setActiveTab( 'graphics' );
	}

	_syncToggles() {
		if ( ! this.root ) return;
		const s = this.preferences.getHudSettings();
		const ghost = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="ghostEnabled"]' ) );
		const toasts = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="splitToastsEnabled"]' ) );
		const dock = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="splitToastsDocked"]' ) );
		const lead = /** @type {HTMLSelectElement | null} */ ( this.root.querySelector( '[data-setting="practiceResetLead"]' ) );
		const fx = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="practiceResetFxEnabled"]' ) );
		const countdown = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="practiceResetCountdownEnabled"]' ) );
		const forest = /** @type {HTMLSelectElement | null} */ ( this.root.querySelector( '[data-setting="forestTrees"]' ) );
		const quality = /** @type {HTMLSelectElement | null} */ ( this.root.querySelector( '[data-setting="graphicsQuality"]' ) );
		const reduceResolution = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="reduceResolution"]' ) );
		const tireMarks = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="tireMarksEnabled"]' ) );
		const smokeVfx = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="smokeVfxEnabled"]' ) );
		const speedUnit = /** @type {HTMLSelectElement | null} */ ( this.root.querySelector( '[data-setting="speedUnit"]' ) );
		const muted = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="audioMuted"]' ) );
		const master = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="masterVolume"]' ) );
		const sfx = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="sfxVolume"]' ) );
		const engine = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="engineVolume"]' ) );
		const botAudio = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="botAudioVolume"]' ) );
		const perfDetails = /** @type {HTMLInputElement | null} */ ( this.root.querySelector( '[data-setting="perfDetailsEnabled"]' ) );
		if ( ghost ) ghost.checked = s.ghostEnabled;
		if ( toasts ) toasts.checked = s.splitToastsEnabled;
		if ( dock ) dock.checked = s.splitToastsDocked;
		if ( lead ) lead.value = String( s.practiceResetLead );
		if ( fx ) fx.checked = s.practiceResetFxEnabled;
		if ( countdown ) countdown.checked = s.practiceResetCountdownEnabled;
		if ( forest ) forest.value = s.forestTrees;
		if ( quality ) quality.value = s.graphicsQuality;
		if ( reduceResolution ) reduceResolution.checked = s.reduceResolution;
		if ( tireMarks ) tireMarks.checked = s.tireMarksEnabled;
		if ( smokeVfx ) smokeVfx.checked = s.smokeVfxEnabled;
		if ( speedUnit ) speedUnit.value = s.speedUnit;
		if ( muted ) muted.checked = s.audioMuted;
		if ( master ) master.value = String( s.masterVolume );
		if ( sfx ) sfx.value = String( s.sfxVolume );
		if ( engine ) engine.value = String( s.engineVolume );
		if ( botAudio ) botAudio.value = String( s.botAudioVolume );
		if ( perfDetails ) perfDetails.checked = s.perfDetailsEnabled;
	}

}
