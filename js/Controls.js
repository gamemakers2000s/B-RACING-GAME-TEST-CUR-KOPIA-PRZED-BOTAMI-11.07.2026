import { createEmptyInput, normalizedToLegacy, legacyToNormalized, clampNormalizedInput } from './core/InputFormat.js';

export class Controls {

	constructor( options = {} ) {

		this.keys = {};
		this.x = 0;
		this.z = 0;
		this.skipTouchUI = Boolean( options.skipTouchUI );

		/** @type {import('./core/InputFormat.js').NormalizedInput | null} */
		this._testInput = null;
		this._normalizedInput = createEmptyInput( 'none' );
		this._lastLegacy = { x: 0, z: 0, touchActive: false };

		// Touch state
		this.touchActive = false;
		this.touchDirX = 0;
		this.touchDirY = 0;
		this.steerPointerId = null;
		this.steerStartX = 0;
		this.steerStartY = 0;

		/** @type {HTMLStyleElement | null} */
		this._touchStyle = null;
		/** @type {HTMLDivElement | null} */
		this._touchContainer = null;

		this._onKeyDown = ( event ) => {
			this.keys[ event.code ] = true;
		};

		this._onKeyUp = ( event ) => {
			this.keys[ event.code ] = false;
		};

		this._onBlur = () => {
			this.keys = {};
			this.touchActive = false;
			this.touchDirX = 0;
			this.touchDirY = 0;
			this.steerPointerId = null;
		};

		window.addEventListener( 'keydown', this._onKeyDown );
		window.addEventListener( 'keyup', this._onKeyUp );
		window.addEventListener( 'blur', this._onBlur );

		if ( ! this.skipTouchUI ) {
			this.setupTouchUI();
		}

	}

	/**
	 * @param {import('./core/InputFormat.js').NormalizedInput} input
	 */
	setTestInput( input ) {
		this._testInput = clampNormalizedInput( input );
	}

	clearTestInput() {
		this._testInput = null;
	}

	getNormalizedInput() {
		return { ...this._normalizedInput };
	}

	getLastLegacyInput() {
		return { ...this._lastLegacy };
	}

	setupTouchUI() {

		if ( ! ( 'ontouchstart' in window ) ) return;

		const css = document.createElement( 'style' );
		css.textContent = `
			.touch-controls { position: absolute; inset: 0; pointer-events: none; z-index: 10; }
			.steer-zone { position: absolute; inset: 0; pointer-events: auto; touch-action: none; }
			.steer-base { position: absolute; width: 140px; height: 140px; margin: -70px 0 0 -70px; border-radius: 50%; background: rgba(255,255,255,0.1); border: 2px solid rgba(255,255,255,0.2); display: none; }
			.steer-knob { position: absolute; top: 50%; left: 50%; width: 60px; height: 60px; margin: -30px 0 0 -30px; border-radius: 50%; background: rgba(255,255,255,0.35); }
		`;
		document.head.appendChild( css );
		this._touchStyle = css;

		const container = document.createElement( 'div' );
		container.className = 'touch-controls';

		const steerZone = document.createElement( 'div' );
		steerZone.className = 'steer-zone';

		const base = document.createElement( 'div' );
		base.className = 'steer-base';
		const knob = document.createElement( 'div' );
		knob.className = 'steer-knob';
		base.appendChild( knob );
		steerZone.appendChild( base );

		container.appendChild( steerZone );
		document.body.appendChild( container );
		this._touchContainer = container;

		const steerRange = 40;

		const beginSteer = ( clientX, clientY, pointerId ) => {
			if ( this.steerPointerId !== null ) return;
			this.steerPointerId = pointerId;
			this.steerStartX = clientX;
			this.steerStartY = clientY;
			this.touchActive = true;
			this.touchDirX = 0;
			this.touchDirY = 0;
			base.style.left = `${ clientX }px`;
			base.style.top = `${ clientY }px`;
			base.style.display = 'block';
		};

		const moveSteer = ( clientX, clientY, pointerId ) => {
			if ( pointerId !== this.steerPointerId ) return;
			let dx = ( clientX - this.steerStartX ) / steerRange;
			let dy = ( clientY - this.steerStartY ) / steerRange;
			const mag = Math.sqrt( dx * dx + dy * dy );

			if ( mag > 1 ) {
				dx /= mag;
				dy /= mag;
			}

			this.touchDirX = dx;
			this.touchDirY = dy;
			knob.style.transform = `translate(${ this.touchDirX * 60 }px, ${ this.touchDirY * 60 }px)`;
		};

		const endSteer = ( pointerId ) => {
			if ( pointerId !== this.steerPointerId ) return;
			this.steerPointerId = null;
			this.touchActive = false;
			this.touchDirX = 0;
			this.touchDirY = 0;
			knob.style.transform = '';
			base.style.display = 'none';
		};

		steerZone.addEventListener( 'pointerdown', ( e ) => {
			steerZone.setPointerCapture( e.pointerId );
			beginSteer( e.clientX, e.clientY, e.pointerId );
		} );

		steerZone.addEventListener( 'pointermove', ( e ) => {
			moveSteer( e.clientX, e.clientY, e.pointerId );
		} );

		steerZone.addEventListener( 'pointerup', ( e ) => endSteer( e.pointerId ) );
		steerZone.addEventListener( 'pointercancel', ( e ) => endSteer( e.pointerId ) );

		steerZone.addEventListener( 'touchstart', ( e ) => {
			if ( e.touches.length === 0 ) return;
			const touch = e.touches[ 0 ];
			beginSteer( touch.clientX, touch.clientY, touch.identifier );
		}, { passive: true } );

		steerZone.addEventListener( 'touchmove', ( e ) => {
			if ( e.touches.length === 0 ) return;
			const touch = e.touches[ 0 ];
			moveSteer( touch.clientX, touch.clientY, touch.identifier );
		}, { passive: true } );

		steerZone.addEventListener( 'touchend', ( e ) => {
			if ( e.changedTouches.length === 0 ) return;
			endSteer( e.changedTouches[ 0 ].identifier );
		} );

		steerZone.addEventListener( 'touchcancel', () => {
			endSteer( this.steerPointerId );
		} );

	}

	update() {

		if ( this._testInput ) {

			const legacy = normalizedToLegacy( this._testInput );
			this.x = legacy.x;
			this.z = legacy.z;
			this._lastLegacy = legacy;
			this._normalizedInput = { ...this._testInput };
			return legacy;

		}

		let x = 0, z = 0;

		// Keyboard

		if ( this.keys[ 'KeyA' ] || this.keys[ 'ArrowLeft' ] ) x -= 1;
		if ( this.keys[ 'KeyD' ] || this.keys[ 'ArrowRight' ] ) x += 1;
		if ( this.keys[ 'KeyW' ] || this.keys[ 'ArrowUp' ] ) z += 1;
		if ( this.keys[ 'KeyS' ] || this.keys[ 'ArrowDown' ] ) z -= 1;

		// Gamepad

		const gamepads = navigator.getGamepads();

		for ( const gp of gamepads ) {

			if ( ! gp ) continue;

			const stickX = gp.axes[ 0 ];
			if ( Math.abs( stickX ) > 0.15 ) x = stickX;

			const rt = gp.buttons[ 7 ] ? gp.buttons[ 7 ].value : 0;
			const lt = gp.buttons[ 6 ] ? gp.buttons[ 6 ].value : 0;

			if ( rt > 0.1 || lt > 0.1 ) z = rt - lt;

			break;

		}

		// Touch — joystick mapped to world space (camera is 45° azimuth)

		if ( this.touchActive ) {

			const jx = this.touchDirX;
			const jy = this.touchDirY;
			const mag = Math.sqrt( jx * jx + jy * jy );

			if ( mag > 0.15 ) {

				x = ( jx + jy ) * Math.SQRT1_2 / mag;
				z = ( - jx + jy ) * Math.SQRT1_2 / mag;

			}

		}

		this.x = x;
		this.z = z;

		const legacy = { x, z, touchActive: this.touchActive };
		this._lastLegacy = legacy;
		this._normalizedInput = legacyToNormalized( legacy, this.touchActive ? 'touch' : 'keyboard' );
		return legacy;

	}

	destroy() {
		window.removeEventListener( 'keydown', this._onKeyDown );
		window.removeEventListener( 'keyup', this._onKeyUp );
		window.removeEventListener( 'blur', this._onBlur );

		this._touchContainer?.remove();
		this._touchStyle?.remove();

		this.keys = {};
		this.clearTestInput();
	}

}
