import { legacyToNormalized } from '../core/InputFormat.js';

const SNAPSHOT_PRECISION = 4;

/**
 * @param {number} value
 * @param {number} [precision]
 */
export function roundNumber( value, precision = SNAPSHOT_PRECISION ) {
	if ( ! Number.isFinite( value ) ) {
		throw new TypeError( `Non-finite debug-state number: ${ value }` );
	}

	const factor = 10 ** precision;
	return Math.round( value * factor ) / factor;
}

/**
 * @param {unknown} value
 * @param {number} [precision]
 */
export function roundValue( value, precision = SNAPSHOT_PRECISION ) {
	if ( typeof value === 'number' ) return roundNumber( value, precision );
	if ( Array.isArray( value ) ) return value.map( ( v ) => roundValue( v, precision ) );
	if ( value && typeof value === 'object' ) {
		/** @type {Record<string, unknown>} */
		const out = {};
		for ( const [ k, v ] of Object.entries( value ) ) {
			out[ k ] = roundValue( v, precision );
		}
		return out;
	}
	return value;
}

/**
 * @param {import('../app/GameApp.js').GameApp} app
 */
export function buildGameState( app ) {
	const vehicle = app.vehicle;
	const pos = vehicle.spherePos;
	const vel = vehicle.sphereVel;
	const speed = Math.sqrt( vel.x * vel.x + vel.z * vel.z );
	const heading = vehicle.container.rotation.y;
	const legacyInput = app.controls.getLastLegacyInput();
	const normalized = app.controls.getNormalizedInput();

	const info = app.renderer.info.render;
	const lap = app.lapTimer;

	return {
		ready: app.ready,
		mode: app.runtime.mode,
		paused: app.paused,
		frame: app.clock.getFrame(),
		simulationTime: app.clock.getSimulationTime(),
		vehicle: {
			position: [ pos.x, pos.y, pos.z ],
			velocity: [ vel.x, vel.y, vel.z ],
			speed,
			heading,
			angularSpeed: vehicle.angularSpeed,
			grounded: pos.y > - 1 && pos.y < 3,
			crashed: pos.y < - 5,
		},
		input: {
			steer: normalized.steer,
			throttle: normalized.throttle,
			brake: normalized.brake,
			reverse: normalized.reverse,
			source: normalized.source,
		},
		lap: {
			number: lap.lap,
			currentTime: lap.currentLapTime,
			lastTime: lap.lastLap === null ? 0 : lap.lastLap,
			bestTime: lap.bestLap === null ? 0 : lap.bestLap,
		},
		bots: {
			count: app.botManager?.getBots().length ?? 0,
			hash: app.botManager?.hasher.current ?? '00000000',
			trackHash: app.trackNavigation?.hash ?? null,
		},
		rendering: {
			width: app.renderer.domElement.width,
			height: app.renderer.domElement.height,
			pixelRatio: app.renderer.getPixelRatio(),
			drawCalls: info.calls,
			triangles: info.triangles,
		},
		errors: app.errors.getErrors(),
		_legacyInput: legacyInput,
	};
}

/**
 * Validate state is JSON-serializable and free of NaN/Infinity.
 * @param {ReturnType<typeof buildGameState>} state
 */
export function validateSerializableState( state ) {
	assertNoBadNumbers( state );
	JSON.stringify( state );
	return state;
}

function assertNoBadNumbers( value, path = 'root' ) {
	if ( typeof value === 'number' ) {
		if ( ! Number.isFinite( value ) ) {
			throw new Error( `Non-finite number at ${ path }` );
		}
		return;
	}
	if ( Array.isArray( value ) ) {
		value.forEach( ( v, i ) => assertNoBadNumbers( v, `${ path }[${ i }]` ) );
		return;
	}
	if ( value && typeof value === 'object' ) {
		for ( const [ k, v ] of Object.entries( value ) ) {
			assertNoBadNumbers( v, `${ path }.${ k }` );
		}
	}
}

export function captureSnapshot( app ) {
	const raw = buildGameState( app );
	delete raw._legacyInput;
	validateSerializableState( raw );
	const rounded = roundValue( raw );
	validateSerializableState( rounded );
	return rounded;
}

export { legacyToNormalized };
