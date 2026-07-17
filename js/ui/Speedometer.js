import {
	SPEED_UNITS,
	formatSpeedValue,
	getSpeedUnitLabel,
	horizontalSpeed,
} from './SpeedUnits.js';

const SPEED_SMOOTHING_SECONDS = 0.12;
const SPEED_DEADZONE_MPS = 0.15;

const UNIT_ACCESSIBILITY_LABELS = Object.freeze( {
	[ SPEED_UNITS.KMH ]: 'kilometres per hour',
	[ SPEED_UNITS.MPH ]: 'miles per hour',
} );

export class Speedometer {

	/**
	 * @param {{
	 *   preferences: import('../settings/PlayerPreferences.js').PlayerPreferences,
	 *   document?: Document,
	 * }} options
	 */
	constructor( options ) {
		this._preferences = options.preferences;
		this._document = options.document ?? document;
		this._unit = this._preferences.getSpeedUnit();
		this._rawMetersPerSecond = 0;
		this._displayMetersPerSecond = 0;
		this._displayedValue = null;

		this._onUnitClick = () => this._preferences.toggleSpeedUnit();
		this._onUnitKeyDown = ( event ) => {
			if ( event.code === 'Enter' || event.code === 'Space' ) event.stopPropagation();
		};
		this._onUnitChange = ( unit ) => {
			this._unit = unit;
			this._renderUnit();
			this._renderValue();
		};

		this._createDom();
		this._unsubscribe = this._preferences.subscribe( this._onUnitChange );
		this._renderUnit();
		this._renderValue();
	}

	/**
	 * @param {number} dt
	 * @param {{ x?: number, y?: number, z?: number } | null | undefined} velocity
	 */
	update( dt, velocity ) {
		this._rawMetersPerSecond = horizontalSpeed( velocity );
		const targetSpeed = this._rawMetersPerSecond < SPEED_DEADZONE_MPS ? 0 : this._rawMetersPerSecond;

		if ( targetSpeed === 0 ) {
			this._displayMetersPerSecond = 0;
		} else {
			const safeDt = Number.isFinite( dt ) ? Math.max( 0, dt ) : 0;
			const alpha = 1 - Math.exp( - safeDt / SPEED_SMOOTHING_SECONDS );
			this._displayMetersPerSecond += ( targetSpeed - this._displayMetersPerSecond ) * alpha;
		}

		this._renderValue();
	}

	reset() {
		this._rawMetersPerSecond = 0;
		this._displayMetersPerSecond = 0;
		this._renderValue();
	}

	destroy() {
		this._unsubscribe?.();
		this._unsubscribe = null;
		this._unitButton?.removeEventListener( 'click', this._onUnitClick );
		this._unitButton?.removeEventListener( 'keydown', this._onUnitKeyDown );
		this._element?.remove();
		this._element = null;
		this._valueElement = null;
		this._unitButton = null;
		this._document = null;
		this._preferences = null;
	}

	_createDom() {
		const existing = this._document.getElementById( 'speedometer' );
		existing?.remove();

		const element = this._document.createElement( 'section' );
		element.id = 'speedometer';
		element.className = 'speedometer ui-panel';
		element.setAttribute( 'aria-label', 'Vehicle speed' );
		element.dataset.testid = 'speedometer';

		const label = this._document.createElement( 'span' );
		label.className = 'speedometer__label';
		label.dataset.testid = 'speedometer-label';
		label.textContent = 'SPEED';

		const reading = this._document.createElement( 'div' );
		reading.className = 'speedometer__reading';

		const value = this._document.createElement( 'output' );
		value.className = 'speedometer__value';
		value.dataset.testid = 'speedometer-value';
		value.setAttribute( 'aria-live', 'off' );

		const unit = this._document.createElement( 'button' );
		unit.type = 'button';
		unit.className = 'speedometer__unit';
		unit.dataset.testid = 'speedometer-unit';
		unit.addEventListener( 'click', this._onUnitClick );
		unit.addEventListener( 'keydown', this._onUnitKeyDown );

		reading.append( value, unit );
		element.append( label, reading );
		this._document.body.appendChild( element );
		this._element = element;
		this._valueElement = value;
		this._unitButton = unit;
	}

	_renderValue() {
		const nextValue = formatSpeedValue( this._displayMetersPerSecond, this._unit );
		if ( nextValue === this._displayedValue ) return;
		this._displayedValue = nextValue;
		if ( this._valueElement ) this._valueElement.textContent = String( nextValue );
	}

	_renderUnit() {
		if ( ! this._unitButton ) return;
		this._unitButton.textContent = getSpeedUnitLabel( this._unit );
		this._unitButton.setAttribute(
			'aria-label',
			`Change speed unit. Currently ${ UNIT_ACCESSIBILITY_LABELS[ this._unit ] }.`,
		);
	}

}
