import { PLAYER_VEHICLES, vehiclesInFamily } from '../../settings/PlayerVehicles.js';
import { UI_ICONS } from './icons.js';

const TRUCKS = vehiclesInFamily( 'trucks' );
const STREET = vehiclesInFamily( 'street' );
const FORMULA = vehiclesInFamily( 'formula' );

function renderFamily( family, testId, vehicles ) {
	return (
		`<section class="vehicle-picker__family" data-testid="${ testId }" aria-labelledby="${ testId }-title">` +
			'<div class="vehicle-picker__family-heading">' +
				`<h3 id="${ testId }-title">${ family }</h3>` +
				`<span>${ vehicles.length }</span>` +
			'</div>' +
			'<div class="vehicle-picker__grid">' +
				vehicles.map( ( vehicle ) => (
					`<button type="button" class="vehicle-card" data-vehicle-id="${ vehicle.id }" ` +
						`data-testid="vehicle-card-${ vehicle.id }" aria-pressed="false">` +
						`<img class="vehicle-card__preview" src="${ vehicle.previewSrc }" width="480" height="270" ` +
							`alt="${ vehicle.label }" decoding="async">` +
						'<span class="vehicle-card__selection" aria-hidden="true">' +
							UI_ICONS.check +
						'</span>' +
						`<span class="vehicle-card__name">${ vehicle.label }</span>` +
					'</button>'
				) ).join( '' ) +
			'</div>' +
		'</section>'
	);
}

/**
 * Shared vehicle selector: inline GARAGE surface in compact mode and a modal
 * over the desktop bento. Selection remains owned by PlayerPreferences.
 */
export class VehiclePicker {

	/**
	 * @param {{
	 *   onVehicleChange?: (vehicleId: string) => void,
	 *   onResetSoloRecord?: () => void,
	 *   onRequestClose?: () => void,
	 * }} [options]
	 */
	constructor( options = {} ) {
		this._onVehicleChange = options.onVehicleChange ?? null;
		this._onResetSoloRecord = options.onResetSoloRecord ?? null;
		this._onRequestClose = options.onRequestClose ?? null;
		this._vehicleId = PLAYER_VEHICLES[ 0 ]?.id ?? '';
		this._modalOpen = false;
		this._inline = false;
		/** @type {HTMLElement | null} */
		this._returnFocus = null;

		const root = document.createElement( 'section' );
		root.className = 'vehicle-picker';
		root.id = 'lobby-panel-garage';
		root.hidden = true;
		root.setAttribute( 'data-testid', 'vehicle-picker' );
		root.setAttribute( 'aria-label', 'Garage vehicle picker' );
		root.innerHTML =
			'<button type="button" class="vehicle-picker__backdrop" data-picker-close tabindex="-1" aria-label="Close garage"></button>' +
			'<div class="vehicle-picker__panel ui-panel">' +
				'<header class="vehicle-picker__header">' +
					'<div>' +
						'<span class="vehicle-picker__eyebrow">Garage</span>' +
						'<h2 id="vehicle-picker-title">Choose your vehicle</h2>' +
					'</div>' +
					'<div class="vehicle-picker__header-actions">' +
						`<strong data-testid="vehicle-position">1/${ PLAYER_VEHICLES.length }</strong>` +
						`<button type="button" class="vehicle-picker__close" data-picker-close aria-label="Close garage">${ UI_ICONS.close }</button>` +
					'</div>' +
				'</header>' +
				'<div class="vehicle-picker__scroll">' +
					renderFamily( 'Trucks', 'vehicle-family-trucks', TRUCKS ) +
					renderFamily( 'Street', 'vehicle-family-street', STREET ) +
					renderFamily( 'Formula', 'vehicle-family-formula', FORMULA ) +
				'</div>' +
				'<section class="vehicle-picker__data" aria-labelledby="player-data-title">' +
					'<div class="vehicle-picker__data-copy">' +
						'<span class="vehicle-picker__eyebrow">Player data</span>' +
						'<h3 id="player-data-title">Solo record</h3>' +
						'<p>Manage the personal record stored for the current track.</p>' +
					'</div>' +
					'<button type="button" class="vehicle-picker__reset" data-reset-solo-open data-testid="reset-solo-record" aria-expanded="false" aria-controls="reset-solo-record-confirm">' +
						'Reset Solo record' +
					'</button>' +
					'<div class="vehicle-picker__confirm" id="reset-solo-record-confirm" data-testid="reset-solo-record-confirm" hidden>' +
						'<strong>Reset this track’s Solo data?</strong>' +
						'<p>This removes the Solo PB, splits, time medals, and ghost. Your selected vehicle, Race medals, and records on other tracks stay untouched.</p>' +
						'<div class="vehicle-picker__confirm-actions">' +
							'<button type="button" class="lobby-btn lobby-btn--ghost" data-reset-solo-cancel data-testid="reset-solo-record-cancel">Cancel</button>' +
							'<button type="button" class="lobby-btn vehicle-picker__confirm-reset" data-reset-solo-confirm data-testid="reset-solo-record-confirm-button">Reset record</button>' +
						'</div>' +
					'</div>' +
					'<p class="vehicle-picker__reset-status" data-testid="reset-solo-record-status" role="status" aria-live="polite"></p>' +
				'</section>' +
			'</div>';

		root.addEventListener( 'click', ( event ) => {
			const target = /** @type {HTMLElement} */ ( event.target );
			if ( target.closest( '[data-reset-solo-open]' ) ) {
				this._showResetConfirmation();
				return;
			}
			if ( target.closest( '[data-reset-solo-cancel]' ) ) {
				this._hideResetConfirmation( { restoreFocus: true } );
				return;
			}
			if ( target.closest( '[data-reset-solo-confirm]' ) ) {
				this._onResetSoloRecord?.();
				this._hideResetConfirmation();
				const status = this.root.querySelector( '[data-testid="reset-solo-record-status"]' );
				if ( status ) status.textContent = 'Solo record reset for the current track.';
				return;
			}
			if ( target.closest( '[data-picker-close]' ) ) {
				this._onRequestClose?.();
				return;
			}
			const card = target.closest( '.vehicle-card' );
			const id = card?.getAttribute( 'data-vehicle-id' );
			if ( ! id ) return;
			this.sync( id );
			this._onVehicleChange?.( id );
			if ( this._modalOpen ) this._onRequestClose?.();
		} );
		root.addEventListener( 'keydown', ( event ) => this._handleKeyDown( event ) );

		this.root = root;
	}

	/**
	 * @param {string} vehicleId
	 */
	sync( vehicleId ) {
		const index = PLAYER_VEHICLES.findIndex( ( vehicle ) => vehicle.id === vehicleId );
		this._vehicleId = index >= 0 ? vehicleId : PLAYER_VEHICLES[ 0 ]?.id ?? '';
		const position = this.root.querySelector( '[data-testid="vehicle-position"]' );
		if ( position ) {
			const selectedIndex = Math.max(
				0,
				PLAYER_VEHICLES.findIndex( ( vehicle ) => vehicle.id === this._vehicleId ),
			);
			position.textContent = `${ selectedIndex + 1 }/${ PLAYER_VEHICLES.length }`;
		}
		for ( const card of this.root.querySelectorAll( '.vehicle-card' ) ) {
			const selected = card.getAttribute( 'data-vehicle-id' ) === this._vehicleId;
			card.classList.toggle( 'is-selected', selected );
			card.setAttribute( 'aria-pressed', String( selected ) );
		}
	}

	showInline() {
		this._inline = true;
		this._modalOpen = false;
		this.root.hidden = false;
		this.root.classList.add( 'is-inline' );
		this.root.classList.remove( 'is-modal' );
		this.root.setAttribute( 'role', 'tabpanel' );
		this.root.removeAttribute( 'aria-modal' );
		this.root.setAttribute( 'aria-labelledby', 'lobby-tab-garage' );
	}

	/**
	 * @param {HTMLElement | null} [opener]
	 */
	openModal( opener = null ) {
		this._inline = false;
		this._modalOpen = true;
		this._returnFocus = opener;
		this.root.hidden = false;
		this.root.classList.remove( 'is-inline' );
		this.root.classList.add( 'is-modal' );
		this.root.setAttribute( 'role', 'dialog' );
		this.root.setAttribute( 'aria-modal', 'true' );
		this.root.setAttribute( 'aria-labelledby', 'vehicle-picker-title' );
		window.requestAnimationFrame( () => this.focusSelected() );
	}

	hide() {
		const restoreFocus = this._modalOpen ? this._returnFocus : null;
		this._hideResetConfirmation();
		const status = this.root.querySelector( '[data-testid="reset-solo-record-status"]' );
		if ( status ) status.textContent = '';
		this._inline = false;
		this._modalOpen = false;
		this._returnFocus = null;
		this.root.hidden = true;
		this.root.classList.remove( 'is-inline', 'is-modal' );
		this.root.removeAttribute( 'role' );
		this.root.removeAttribute( 'aria-modal' );
		this.root.removeAttribute( 'aria-labelledby' );
		restoreFocus?.focus();
	}

	isModalOpen() {
		return this._modalOpen;
	}

	focusSelected() {
		const selected = /** @type {HTMLElement | null} */ (
			[ ...this.root.querySelectorAll( '.vehicle-card' ) ].find(
				( card ) => card.getAttribute( 'data-vehicle-id' ) === this._vehicleId,
			) ?? null
		);
		( selected ?? this.root.querySelector( '.vehicle-picker__close' ) )?.focus();
	}

	destroy() {
		this.root.remove();
		this._onVehicleChange = null;
		this._onResetSoloRecord = null;
		this._onRequestClose = null;
		this._returnFocus = null;
	}

	/**
	 * @param {KeyboardEvent} event
	 */
	_handleKeyDown( event ) {
		if ( event.key === 'Escape' && this._isResetConfirmationVisible() ) {
			event.preventDefault();
			event.stopPropagation();
			this._hideResetConfirmation( { restoreFocus: true } );
			return;
		}
		if ( ! this._modalOpen ) return;
		if ( event.key === 'Escape' ) {
			event.preventDefault();
			event.stopPropagation();
			this._onRequestClose?.();
			return;
		}
		if ( event.key !== 'Tab' ) return;
		const focusable = [
			...this.root.querySelectorAll( 'button:not([disabled]):not([tabindex="-1"])' ),
		].filter(
			( element ) => /** @type {HTMLElement} */ ( element ).offsetParent !== null,
		);
		if ( focusable.length === 0 ) return;
		const first = /** @type {HTMLElement} */ ( focusable[ 0 ] );
		const last = /** @type {HTMLElement} */ ( focusable[ focusable.length - 1 ] );
		if ( event.shiftKey && document.activeElement === first ) {
			event.preventDefault();
			last.focus();
		} else if ( ! event.shiftKey && document.activeElement === last ) {
			event.preventDefault();
			first.focus();
		}
	}

	_isResetConfirmationVisible() {
		const confirmation = this.root.querySelector( '[data-testid="reset-solo-record-confirm"]' );
		return Boolean( confirmation && ! confirmation.hasAttribute( 'hidden' ) );
	}

	_showResetConfirmation() {
		const confirmation = this.root.querySelector( '[data-testid="reset-solo-record-confirm"]' );
		const trigger = this.root.querySelector( '[data-testid="reset-solo-record"]' );
		const status = this.root.querySelector( '[data-testid="reset-solo-record-status"]' );
		confirmation?.removeAttribute( 'hidden' );
		trigger?.setAttribute( 'aria-expanded', 'true' );
		if ( status ) status.textContent = '';
		/** @type {HTMLElement | null} */ (
			this.root.querySelector( '[data-testid="reset-solo-record-cancel"]' )
		)?.focus();
	}

	/**
	 * @param {{ restoreFocus?: boolean }} [options]
	 */
	_hideResetConfirmation( options = {} ) {
		const confirmation = this.root.querySelector( '[data-testid="reset-solo-record-confirm"]' );
		const trigger = /** @type {HTMLElement | null} */ (
			this.root.querySelector( '[data-testid="reset-solo-record"]' )
		);
		confirmation?.setAttribute( 'hidden', '' );
		trigger?.setAttribute( 'aria-expanded', 'false' );
		if ( options.restoreFocus ) trigger?.focus();
	}
}
