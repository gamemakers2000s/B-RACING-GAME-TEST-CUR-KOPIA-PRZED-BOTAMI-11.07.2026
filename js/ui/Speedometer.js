import {
	SPEED_UNITS,
	convertSpeed,
	formatSpeedValue,
	getSpeedUnitLabel,
	horizontalSpeed,
} from './SpeedUnits.js';

const SPEED_SMOOTHING_SECONDS = 0.12;
const SPEED_DEADZONE_MPS = 0.15;

// Gauge arc full-scale per unit: vehicle top speed is 1.5 × 12.5 world m/s
// (≈67.5 km/h / 42 mph); rounded up so physics overshoot (jumps) still fits.
const GAUGE_SCALE_MAX = Object.freeze( {
	[ SPEED_UNITS.KMH ]: 80,
	[ SPEED_UNITS.MPH ]: 50,
} );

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

		const gauge = this._document.createElementNS( 'http://www.w3.org/2000/svg', 'svg' );
		gauge.setAttribute( 'class', 'speedometer__gauge' );
		gauge.setAttribute( 'viewBox', '0 0 120 68' );
		gauge.setAttribute( 'aria-hidden', 'true' );
		gauge.innerHTML =
			'<defs><linearGradient id="speed-gauge-grad" x1="0" y1="0" x2="1" y2="0">' +
			'<stop offset="0" stop-color="#58cc02" />' +
			'<stop offset="0.55" stop-color="#ffc531" />' +
			'<stop offset="1" stop-color="#ff4b4b" />' +
			'</linearGradient></defs>' +
			'<path class="speedometer__gauge-track" d="M12 60 A 48 48 0 0 1 108 60" />' +
			'<path class="speedometer__gauge-ticks" d="M12 60 A 48 48 0 0 1 108 60" pathLength="100" />' +
			'<path class="speedometer__gauge-fill" data-testid="speedometer-gauge-fill" d="M12 60 A 48 48 0 0 1 108 60" />';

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
		element.append( gauge, label, reading );
		this._document.body.appendChild( element );
		this._element = element;
		this._valueElement = value;
		this._unitButton = unit;
		this._gaugeFill = /** @type {SVGPathElement | null} */ ( gauge.querySelector( '.speedometer__gauge-fill' ) );
		this._gaugeLength = 0;
	}

	_renderValue() {
		const nextValue = formatSpeedValue( this._displayMetersPerSecond, this._unit );
		if ( nextValue === this._displayedValue ) return;
		this._displayedValue = nextValue;
		if ( this._valueElement ) this._valueElement.textContent = String( nextValue );
		this._renderGauge();
	}

	_renderGauge() {
		if ( ! this._gaugeFill ) return;
		if ( ! this._gaugeLength ) {
			try {
				this._gaugeLength = this._gaugeFill.getTotalLength();
			} catch {
				this._gaugeLength = 0;
			}
			if ( ! this._gaugeLength ) return;
			this._gaugeFill.style.strokeDasharray = String( this._gaugeLength );
		}
		const scale = GAUGE_SCALE_MAX[ this._unit ] ?? GAUGE_SCALE_MAX[ SPEED_UNITS.KMH ];
		const frac = Math.min( 1, Math.max( 0, convertSpeed( this._displayMetersPerSecond, this._unit ) / scale ) );
		this._gaugeFill.style.strokeDashoffset = String( this._gaugeLength * ( 1 - frac ) );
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
