import * as THREE from 'three';
import { createImpactBuffer } from './ImpactSound.js';
// RPM range is owned by the engine synth; import it so the 0..1 gear model
// here and the worklet's normalization can't drift apart.
import { RPM_IDLE, RPM_MAX } from './EngineWorklet.js';

function remap( value, inMin, inMax, outMin, outMax ) {

	return outMin + ( outMax - outMin ) * ( ( value - inMin ) / ( inMax - inMin ) );

}

const NUM_GEARS = 3;
const UPSHIFT_RPM = 0.92;
const DOWNSHIFT_RPM = 0.35;
const SHIFT_COOLDOWN = 0.35;
const SHIFT_CUT = 0.12; // throttle-cut at the start of a shift ("bra-ap braap")

// Collisions below this velocity use the dull-knock buffer set, above it the
// crunch set; velocity also drives per-hit volume and tone up to the ceiling.
const IMPACT_HARD_VELOCITY = 2.5;
const IMPACT_MAX_VELOCITY = 6;

// Camera follows at ~16 units. refDistance well below that puts a source
// ~7 dB down at nominal distance — the environment should sound "over there".
const REF_DISTANCE = 7;

// The engine is the player's own car: a reference distance below the camera
// distance keeps it fairly present, but not right at the ear.
const ENGINE_REF_DISTANCE = 11;

// Bots fall off sooner so distant pack noise does not fill the mix.
const BOT_REF_DISTANCE = 3;
const BOT_ENGINE_REF_DISTANCE = 4.5;
// Soft fade then hard mute so far-away bots do not keep humming.
const BOT_AUDIO_FADE_START = 16;
const BOT_AUDIO_MAX_DISTANCE = 36;

// Fixed high-end rolloff on the engine — a touch of air-absorption "distance"
// without the full perspective lowpass the environment sources get.
const ENGINE_CUTOFF = 5500;

/** Default bot audio preference (0–1). Kept for docs/call sites. */
export const DEFAULT_BOT_AUDIO_VOLUME = 0.6;

/**
 * @param {number} distance
 * @returns {number} 0..1 gain for bot voices
 */
function botDistanceGain( distance ) {

	if ( distance >= BOT_AUDIO_MAX_DISTANCE ) return 0;
	if ( distance <= BOT_AUDIO_FADE_START ) return 1;
	return 1 - ( distance - BOT_AUDIO_FADE_START ) / ( BOT_AUDIO_MAX_DISTANCE - BOT_AUDIO_FADE_START );

}

// PannerNode only attenuates and pans, so a distance lowpass (exaggerated air
// absorption) is added separately: open when close, darkening with distance.
const _listenerPos = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _syncPos = new THREE.Vector3();
const _syncQuat = new THREE.Quaternion();
const _syncScale = new THREE.Vector3();
const _syncOrient = new THREE.Vector3();
const _syncForward = new THREE.Vector3();
const _syncUp = new THREE.Vector3();

function distanceCutoff( distance ) {

	return THREE.MathUtils.clamp(
		24000 * Math.pow( 6 / Math.max( distance, 6 ), 1.9 ),
		1200, 24000
	);

}

/**
 * Snap AudioParam triples immediately. Three.js uses linearRampToValueAtTime in
 * PositionalAudio/AudioListener.updateMatrixWorld, which Chrome often fails to
 * keep up with — sources freeze near spawn while the camera keeps moving.
 * Assigning `.value` cancels pending automation and updates the live value;
 * setValueAtTime alone is not reliable to read back (or hear) in Chromium.
 * @param {AudioParam} px
 * @param {AudioParam} py
 * @param {AudioParam} pz
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} t
 */
function setAudioParamVec3( px, py, pz, x, y, z, t ) {

	px.cancelScheduledValues( t );
	py.cancelScheduledValues( t );
	pz.cancelScheduledValues( t );
	px.value = x;
	py.value = y;
	pz.value = z;
	px.setValueAtTime( x, t );
	py.setValueAtTime( y, t );
	pz.setValueAtTime( z, t );

}

/**
 * Strip Three's built-in panner/listener linearRamp sync from updateMatrixWorld.
 * GameAudio.syncSpatialTransforms owns Web Audio poses; otherwise renderer.render
 * re-applies ramps after our snap and Chrome freezes sources at spawn.
 * @param {THREE.Object3D} object3d
 */
export function disableThreeSpatialAutoSync( object3d ) {

	object3d.updateMatrixWorld = function ( force ) {

		THREE.Object3D.prototype.updateMatrixWorld.call( this, force );

	};

}

/**
 * Force-sync a PositionalAudio panner from its world matrix (skips Three's ramp path).
 * @param {THREE.PositionalAudio | null | undefined} audio
 * @param {number} t
 */
function syncPositionalAudio( audio, t ) {

	if ( ! audio?.panner ) return;

	// updateWorldMatrix updates parents/matrixWorld without PositionalAudio's ramp sync.
	audio.updateWorldMatrix( true, false );
	audio.matrixWorld.decompose( _syncPos, _syncQuat, _syncScale );
	_syncOrient.set( 0, 0, 1 ).applyQuaternion( _syncQuat );

	const panner = audio.panner;
	if ( panner.positionX ) {

		setAudioParamVec3(
			panner.positionX, panner.positionY, panner.positionZ,
			_syncPos.x, _syncPos.y, _syncPos.z, t,
		);
		setAudioParamVec3(
			panner.orientationX, panner.orientationY, panner.orientationZ,
			_syncOrient.x, _syncOrient.y, _syncOrient.z, t,
		);

	} else {

		panner.setPosition( _syncPos.x, _syncPos.y, _syncPos.z );
		panner.setOrientation( _syncOrient.x, _syncOrient.y, _syncOrient.z );

	}

}

// Outdoor "air" impulse response: sparse early reflections + a short dark tail.
function createOutdoorIR( context ) {

	const sr = context.sampleRate;
	const length = Math.floor( 1.1 * sr );
	const buffer = context.createBuffer( 2, length, sr );

	for ( let ch = 0; ch < 2; ch ++ ) {

		const data = buffer.getChannelData( ch );

		// Early reflections: ground bounce + scattered distant objects
		for ( let r = 0; r < 8; r ++ ) {

			const t = 0.015 + Math.random() * 0.08;
			const idx = Math.floor( t * sr );
			data[ idx ] += ( Math.random() * 2 - 1 ) * ( 0.5 - r * 0.05 );

		}

		// Diffuse tail: lowpassed noise, exponential decay
		let lp = 0;
		const lpCoeff = 1 - Math.exp( - 2 * Math.PI * 2200 / sr );
		const start = Math.floor( 0.05 * sr );

		for ( let i = start; i < length; i ++ ) {

			const t = ( i - start ) / sr;
			lp += ( Math.random() * 2 - 1 - lp ) * lpCoeff;
			data[ i ] += lp * Math.exp( - t / 0.32 ) * 0.35;

		}

	}

	return buffer;

}

/**
 * Per-vehicle positional engine + skid voice sharing GameAudio's bus.
 */
class VehicleAudioVoice {

	/**
	 * @param {GameAudio} bus
	 * @param {number|string} id
	 * @param {THREE.Object3D} target
	 * @param {number} volumeScale
	 * @param {boolean} [isBot]
	 */
	constructor( bus, id, target, volumeScale, isBot = false ) {

		this.bus = bus;
		this.id = id;
		this.target = target;
		this.volumeScale = volumeScale;
		this.isBot = Boolean( isBot );
		this.sampleRefDistance = this.isBot ? BOT_REF_DISTANCE : REF_DISTANCE;
		this.engineRefDistance = this.isBot ? BOT_ENGINE_REF_DISTANCE : ENGINE_REF_DISTANCE;

		this.rpm = 0;
		this.gear = 0;
		this.shiftCooldown = 0;

		this.engineGain = null;
		this.engineRpmParam = null;
		this.engineLoadParam = null;
		/** @type {AudioWorkletNode | null} */
		this.engineNode = null;
		/** @type {THREE.PositionalAudio | null} */
		this.enginePositional = null;

		this.skidSound = null;
		this.skidTone = null;
		/** @type {BiquadFilterNode[]} */
		this.distanceFilters = [];

		const skid = bus.createSampleSource(
			bus.reverbSend,
			target,
			this.distanceFilters,
			this.sampleRefDistance,
		);
		this.skidSound = skid.sound;
		this.skidTone = skid.tone;

		if ( bus._skidBuffer ) {

			this._applySkidBuffer( bus._skidBuffer );

		}

	}

	/**
	 * @param {AudioBuffer} buffer
	 */
	_applySkidBuffer( buffer ) {

		this.skidSound.setBuffer( buffer );
		this.skidSound.setLoop( true );
		this.skidSound.setVolume( 0 );
		if ( this.bus.unlocked && ! this.skidSound.isPlaying ) this.skidSound.play();

	}

	async initEngine() {

		const bus = this.bus;
		const ctx = bus.listener.context;

		await bus.ensureEngineWorklet();

		const node = new AudioWorkletNode( ctx, 'engine-sound', {
			numberOfInputs: 0,
			outputChannelCount: [ 1 ],
		} );

		this.engineNode = node;
		this.engineGain = ctx.createGain();
		this.engineGain.gain.value = 0;
		node.connect( this.engineGain );

		const tone = bus.neutralLowpass();
		tone.frequency.value = ENGINE_CUTOFF;

		const audio = new THREE.PositionalAudio( bus.listener );
		disableThreeSpatialAutoSync( audio );
		audio.setRefDistance( this.engineRefDistance );
		audio.panner.panningModel = 'equalpower';
		audio.setFilter( tone );
		audio.setNodeSource( this.engineGain );
		this.target.add( audio );
		this.enginePositional = audio;

		// Post-panner wet send so reverb follows spatialization (same as skid).
		audio.gain.connect( bus.engineReverbSend );

		this.engineRpmParam = node.parameters.get( 'rpm' );
		this.engineLoadParam = node.parameters.get( 'load' );

	}

	/**
	 * @param {number} dt
	 * @param {number} speed
	 * @param {number} throttle
	 * @param {number} driftIntensity
	 */
	update( dt, speed, throttle, driftIntensity ) {

		const bus = this.bus;
		const absSpeed = THREE.MathUtils.clamp( Math.abs( speed ), 0, 1 );
		// Only forward throttle counts as engine load. Brake/reverse (throttle < 0)
		// should let RPM fall so downshifts can fire as the car decelerates.
		const load = THREE.MathUtils.clamp( Math.max( 0, throttle ), 0, 1 );

		const gearWindow = 1 / NUM_GEARS;
		const gearStart = this.gear * gearWindow;
		const inGear = THREE.MathUtils.clamp( ( absSpeed - gearStart ) / gearWindow, 0, 1 );

		let targetRpm = inGear * 0.85 + load * 0.2;
		targetRpm = THREE.MathUtils.clamp( targetRpm, 0, 1.05 );

		// Rise rate is deliberately gentle so each gear holds long enough to be
		// audible given the car's ~1.5s 0→max acceleration curve.
		const riseRate = 4;
		const fallRate = 4;
		const rate = targetRpm > this.rpm ? ( riseRate * ( 0.3 + load ) ) : fallRate;
		this.rpm = THREE.MathUtils.lerp( this.rpm, targetRpm, Math.min( 1, dt * rate ) );

		this.shiftCooldown = Math.max( 0, this.shiftCooldown - dt );

		if ( this.shiftCooldown === 0 ) {

			if ( this.rpm > UPSHIFT_RPM && this.gear < NUM_GEARS - 1 && load > 0.1 ) {

				this.gear ++;
				this.rpm = 0.45;
				this.shiftCooldown = SHIFT_COOLDOWN;

			} else if ( this.rpm < DOWNSHIFT_RPM && this.gear > 0 ) {

				this.gear --;
				this.rpm = 0.78;
				this.shiftCooldown = SHIFT_COOLDOWN;

			}

		}

		const now = bus.listener.context.currentTime;

		bus.listener.getWorldPosition( _listenerPos );
		this.target.getWorldPosition( _targetPos );
		const distance = _listenerPos.distanceTo( _targetPos );
		const cutoff = distanceCutoff( distance );

		for ( const filter of this.distanceFilters ) {

			filter.frequency.setTargetAtTime( cutoff, now, 0.1 );

		}

		const scale = this.volumeScale * ( this.isBot ? botDistanceGain( distance ) : 1 );

		if ( this.engineRpmParam ) {

			// Cut throttle at the start of each shift so the synth sputters
			const shifting = this.shiftCooldown > SHIFT_COOLDOWN - SHIFT_CUT;

			this.engineRpmParam.value = RPM_IDLE + ( RPM_MAX - RPM_IDLE ) * this.rpm;
			this.engineLoadParam.value = shifting ? 0 : load;

			const targetVol = remap( absSpeed + load * 0.5, 0, 1.5, 0.06, 0.3 );
			this.engineGain.gain.setTargetAtTime(
				targetVol * bus._engineVolume * scale,
				now,
				0.08,
			);

		}

		if ( this.skidSound.buffer ) {

			const shouldSkid = driftIntensity > 0.5;
			let skidVol = 0;

			if ( shouldSkid ) {

				skidVol = remap(
					THREE.MathUtils.clamp( driftIntensity, 0.5, 2.0 ),
					0.5, 2.0, 0.08, 0.35
				);

			}

			this.skidSound.gain.gain.setTargetAtTime(
				skidVol * bus._sfxVolume * scale,
				now,
				0.05,
			);

			const skidPitch = THREE.MathUtils.clamp( Math.abs( speed ), 1, 3 );
			const curPitch = this.skidSound.getPlaybackRate();
			this.skidSound.setPlaybackRate( THREE.MathUtils.lerp( curPitch, skidPitch, 0.1 ) );

			// Tone opens as the drift digs in: light slides stay dull,
			// hard drifts scream
			const intensity01 = THREE.MathUtils.clamp(
				remap( driftIntensity, 0.5, 1.6, 0, 1 ), 0, 1
			);
			this.skidTone.frequency.setTargetAtTime( 2500 + intensity01 * 7500, now, 0.1 );

		}

	}

	dispose() {

		if ( this.skidSound ) {

			if ( this.skidSound.isPlaying ) this.skidSound.stop();
			this.skidSound.removeFromParent();
			this.skidSound = null;

		}

		if ( this.enginePositional ) {

			try {

				this.enginePositional.gain.disconnect( this.bus.engineReverbSend );

			} catch {

				// Already disconnected.

			}
			this.enginePositional.removeFromParent();
			this.enginePositional = null;

		}

		if ( this.engineNode ) {

			this.engineNode.disconnect();
			this.engineNode = null;

		}

		if ( this.engineGain ) {

			this.engineGain.disconnect();
			this.engineGain = null;

		}

		this.engineRpmParam = null;
		this.engineLoadParam = null;
		this.distanceFilters.length = 0;

	}

}

export class GameAudio {

	constructor() {

		this.listener = null;
		this.reverbSend = null;
		this.impactReverbSend = null;
		this.engineReverbSend = null;
		this.impactBuffers = [];
		this.impactPlayers = [];
		this.impactIndex = 0;
		/** @type {BiquadFilterNode[]} */
		this._impactDistanceFilters = [];
		/** @type {THREE.Object3D | null} */
		this._impactHost = null;
		this.unlocked = false;

		/** @type {Map<number|string, VehicleAudioVoice>} */
		this.voices = new Map();
		/** @type {AudioBuffer | null} */
		this._skidBuffer = null;
		this._engineInitPending = false;
		/** @type {Promise<void> | null} */
		this._engineWorkletPromise = null;

		this._muted = false;
		this._masterVolume = 1;
		this._sfxVolume = 1;
		this._engineVolume = 1;

	}

	/**
	 * @param {{
	 *   muted?: boolean,
	 *   masterVolume?: number,
	 *   sfxVolume?: number,
	 *   engineVolume?: number,
	 * }} mix
	 */
	applyMix( mix = {} ) {

		if ( typeof mix.muted === 'boolean' ) this._muted = mix.muted;
		if ( mix.masterVolume !== undefined ) {
			const n = Number( mix.masterVolume );
			if ( Number.isFinite( n ) ) this._masterVolume = Math.min( 1, Math.max( 0, n ) );
		}
		if ( mix.sfxVolume !== undefined ) {
			const n = Number( mix.sfxVolume );
			if ( Number.isFinite( n ) ) this._sfxVolume = Math.min( 1, Math.max( 0, n ) );
		}
		if ( mix.engineVolume !== undefined ) {
			const n = Number( mix.engineVolume );
			if ( Number.isFinite( n ) ) this._engineVolume = Math.min( 1, Math.max( 0, n ) );
		}

		this._applyMasterGain();

	}

	_applyMasterGain() {

		if ( ! this.listener ) return;
		this.listener.setMasterVolume( this._muted ? 0 : this._masterVolume );

	}

	// Shared listener + outdoor bus. Voices attach via addVoice(id, target).
	/**
	 * @param {THREE.Camera} camera
	 * @param {THREE.Object3D} [playerTarget] optional; when given, adds voice id 0 at full scale
	 */
	init( camera, playerTarget ) {

		this.listener = new THREE.AudioListener();
		disableThreeSpatialAutoSync( this.listener );
		camera.add( this.listener );
		this._applyMasterGain();

		// Shared outdoor reverb: sources send into one convolver. Impacts get
		// a hotter send — a crash reads as "in the world" mainly through its
		// environmental tail, which a brief transient otherwise barely excites.
		const ctx = this.listener.context;
		const convolver = ctx.createConvolver();
		convolver.buffer = createOutdoorIR( ctx );
		convolver.connect( this.listener.getInput() );

		this.reverbSend = ctx.createGain();
		this.reverbSend.gain.value = 0.15;
		this.reverbSend.connect( convolver );

		this.impactReverbSend = ctx.createGain();
		this.impactReverbSend.gain.value = 0.35;
		this.impactReverbSend.connect( convolver );

		this.engineReverbSend = ctx.createGain();
		this.engineReverbSend.gain.value = 0.11;
		this.engineReverbSend.connect( convolver );

		this._impactHost = playerTarget ?? new THREE.Object3D();
		this._engineInitPending = true;

		// Collision one-shots: two hardness sets of three seeded variations
		// each (soft knocks dully, hard crunches). Three shared players swap
		// in a random buffer per hit and add rate/tone variation on top.
		for ( let i = 0; i < 3; i ++ ) this.impactBuffers.push( createImpactBuffer( ctx, i + 1, 0.4 ) );
		for ( let i = 0; i < 3; i ++ ) this.impactBuffers.push( createImpactBuffer( ctx, i + 4, 1.0 ) );
		for ( let i = 0; i < 3; i ++ ) {

			this.impactPlayers.push(
				this.createSampleSource( this.impactReverbSend, this._impactHost, this._impactDistanceFilters )
			);

		}

		if ( playerTarget ) {

			this.addVoice( 0, playerTarget, { volumeScale: 1 } );

		}

		const loader = new THREE.AudioLoader();

		loader.load( 'audio/skid.ogg', ( buffer ) => {

			this._skidBuffer = buffer;
			for ( const voice of this.voices.values() ) {

				voice._applySkidBuffer( buffer );

			}

		} );

		const unlock = () => {

			if ( this.unlocked ) return;
			this.unlocked = true;

			if ( ctx.state === 'suspended' ) ctx.resume();

			if ( this._engineInitPending ) {

				this._engineInitPending = false;
				this._initAllEngines().catch( ( e ) => {

					console.warn( 'Engine synth unavailable:', e );

				} );

			}

			this.startSounds();

			window.removeEventListener( 'keydown', unlock );
			window.removeEventListener( 'click', unlock );
			window.removeEventListener( 'touchstart', unlock );

		};

		window.addEventListener( 'keydown', unlock );
		window.addEventListener( 'click', unlock );
		window.addEventListener( 'touchstart', unlock );

		// Pause all audio when the tab is hidden; resume once it's visible
		// again (only if the user has already interacted to unlock playback).
		document.addEventListener( 'visibilitychange', () => {

			if ( document.hidden ) {

				if ( ctx.state === 'running' ) ctx.suspend();

			} else if ( this.unlocked && ctx.state === 'suspended' ) {

				ctx.resume();

			}

		} );

	}

	ensureEngineWorklet() {

		if ( ! this._engineWorkletPromise ) {

			const ctx = this.listener.context;
			const workletPath = new URL( 'js/EngineWorklet.js', new URL( import.meta.env.BASE_URL, window.location.href ) ).href;
			this._engineWorkletPromise = ctx.audioWorklet.addModule( workletPath );

		}

		return this._engineWorkletPromise;

	}

	async _initAllEngines() {

		await this.ensureEngineWorklet();
		for ( const voice of this.voices.values() ) {

			if ( ! voice.engineRpmParam ) await voice.initEngine();

		}

	}

	/**
	 * @param {number|string} id
	 * @param {THREE.Object3D} target
	 * @param {{ volumeScale?: number, isBot?: boolean }} [options]
	 */
	addVoice( id, target, options = {} ) {

		if ( this.voices.has( id ) ) this.removeVoice( id );

		const volumeScale = options.volumeScale ?? 1;
		const isBot = Boolean( options.isBot );
		const voice = new VehicleAudioVoice( this, id, target, volumeScale, isBot );
		this.voices.set( id, voice );

		if ( this.unlocked && ! this._engineInitPending ) {

			voice.initEngine().catch( ( e ) => {

				console.warn( 'Engine synth unavailable:', e );

			} );

		}

		return voice;

	}

	/**
	 * @param {number|string} id
	 */
	removeVoice( id ) {

		const voice = this.voices.get( id );
		if ( ! voice ) return;
		voice.dispose();
		this.voices.delete( id );

	}

	/**
	 * Keep voices in sync with the active vehicle roster (player + bots).
	 * @param {Iterable<{ id: number|string, target: THREE.Object3D, volumeScale?: number, isBot?: boolean }>} desired
	 */
	syncVoices( desired ) {

		const next = new Map();
		for ( const entry of desired ) {

			next.set( entry.id, entry );

		}

		for ( const id of [ ...this.voices.keys() ] ) {

			if ( ! next.has( id ) ) this.removeVoice( id );

		}

		for ( const entry of next.values() ) {

			const existing = this.voices.get( entry.id );
			const isBot = Boolean( entry.isBot );
			if ( existing && existing.target === entry.target ) {

				existing.volumeScale = entry.volumeScale ?? existing.volumeScale;
				existing.isBot = isBot;
				existing.sampleRefDistance = isBot ? BOT_REF_DISTANCE : REF_DISTANCE;
				existing.engineRefDistance = isBot ? BOT_ENGINE_REF_DISTANCE : ENGINE_REF_DISTANCE;
				existing.skidSound?.setRefDistance( existing.sampleRefDistance );
				existing.enginePositional?.setRefDistance( existing.engineRefDistance );
				continue;

			}

			this.addVoice( entry.id, entry.target, {
				volumeScale: entry.volumeScale ?? 1,
				isBot,
			} );

		}

	}

	// A transparent-until-driven lowpass. filters[0] on each source is the
	// perspective/distance filter; sample sources add a second for tone.
	neutralLowpass() {

		const filter = this.listener.context.createBiquadFilter();
		filter.type = 'lowpass';
		filter.Q.value = 0.0001;
		filter.frequency.value = 24000;

		return filter;

	}

	/**
	 * Positional source on `target`. filters[0] is the distance filter.
	 * @param {BiquadFilterNode[]} filters
	 * @param {THREE.Object3D} target
	 * @param {BiquadFilterNode[]} distanceFilterList
	 * @param {number} [refDistance]
	 */
	makePositional( filters, target, distanceFilterList, refDistance = REF_DISTANCE ) {

		const audio = new THREE.PositionalAudio( this.listener );
		disableThreeSpatialAutoSync( audio );
		audio.setRefDistance( refDistance );
		audio.panner.panningModel = 'equalpower';
		audio.setFilters( filters );
		distanceFilterList.push( filters[ 0 ] );
		target.add( audio );

		return audio;

	}

	/**
	 * Sample player: distance filter + tone filter; reverb tapped post-gain.
	 * @param {GainNode} reverbSend
	 * @param {THREE.Object3D} target
	 * @param {BiquadFilterNode[]} distanceFilterList
	 * @param {number} [refDistance]
	 */
	createSampleSource( reverbSend, target, distanceFilterList, refDistance = REF_DISTANCE ) {

		const tone = this.neutralLowpass();
		const audio = this.makePositional(
			[ this.neutralLowpass(), tone ],
			target,
			distanceFilterList,
			refDistance,
		);
		audio.gain.connect( reverbSend );

		return { sound: audio, tone };

	}

	startSounds() {

		for ( const voice of this.voices.values() ) {

			if ( voice.skidSound?.buffer && ! voice.skidSound.isPlaying ) {

				voice.skidSound.play();

			}

		}

	}

	/**
	 * @param {number|string} id
	 * @param {number} dt
	 * @param {number} speed
	 * @param {number} throttle
	 * @param {number} driftIntensity
	 */
	updateVoice( id, dt, speed, throttle, driftIntensity ) {

		const voice = this.voices.get( id );
		if ( voice ) voice.update( dt, speed, throttle, driftIntensity );

	}

	/**
	 * Force listener + source panners to the current world poses via setValueAtTime.
	 * Call after renderer.render — Three's built-in ramp sync is disabled on our
	 * audio nodes, so this is the sole owner of Web Audio listener/panner poses.
	 */
	syncSpatialTransforms() {

		if ( ! this.listener || ! this.unlocked ) return;

		const ctx = this.listener.context;
		if ( ctx.state !== 'running' ) return;

		const t = ctx.currentTime;

		this.listener.updateWorldMatrix( true, false );
		this.listener.matrixWorld.decompose( _syncPos, _syncQuat, _syncScale );
		_syncForward.set( 0, 0, - 1 ).applyQuaternion( _syncQuat );
		_syncUp.set( 0, 1, 0 ).applyQuaternion( _syncQuat );

		const native = ctx.listener;
		if ( native.positionX ) {

			setAudioParamVec3(
				native.positionX, native.positionY, native.positionZ,
				_syncPos.x, _syncPos.y, _syncPos.z, t,
			);
			setAudioParamVec3(
				native.forwardX, native.forwardY, native.forwardZ,
				_syncForward.x, _syncForward.y, _syncForward.z, t,
			);
			setAudioParamVec3(
				native.upX, native.upY, native.upZ,
				_syncUp.x, _syncUp.y, _syncUp.z, t,
			);

		} else {

			native.setPosition( _syncPos.x, _syncPos.y, _syncPos.z );
			native.setOrientation(
				_syncForward.x, _syncForward.y, _syncForward.z,
				_syncUp.x, _syncUp.y, _syncUp.z,
			);

		}

		for ( const voice of this.voices.values() ) {

			syncPositionalAudio( voice.enginePositional, t );
			if ( voice.skidSound && ( voice.skidSound.hasPlaybackControl === false || voice.skidSound.isPlaying ) ) {

				syncPositionalAudio( voice.skidSound, t );

			}

		}

		for ( const { sound } of this.impactPlayers ) {

			if ( sound?.isPlaying ) syncPositionalAudio( sound, t );

		}

	}

	/**
	 * Convenience: update player voice id 0 (legacy call sites).
	 * @param {number} dt
	 * @param {number} speed
	 * @param {number} throttle
	 * @param {number} driftIntensity
	 */
	update( dt, speed, throttle, driftIntensity ) {

		this.updateVoice( 0, dt, speed, throttle, driftIntensity );

	}

	/**
	 * @param {number} impactVelocity
	 * @param {{ volumeScale?: number, target?: THREE.Object3D, isBot?: boolean }} [options]
	 */
	playImpact( impactVelocity, options = {} ) {

		if ( ! this.unlocked ) return;

		const volumeScale = options.volumeScale ?? 1;
		const target = options.target ?? this._impactHost;
		const isBot = Boolean( options.isBot );

		if ( target && this.listener && isBot ) {

			this.listener.getWorldPosition( _listenerPos );
			target.getWorldPosition( _targetPos );
			if ( botDistanceGain( _listenerPos.distanceTo( _targetPos ) ) <= 0 ) return;

		}

		// Round-robin a player; swap in a random buffer from the soft or hard
		// set so repeated hits of the same strength still differ.
		const { sound, tone } = this.impactPlayers[ this.impactIndex % this.impactPlayers.length ];
		this.impactIndex ++;

		const set = impactVelocity < IMPACT_HARD_VELOCITY ? 0 : 3;
		const buffer = this.impactBuffers[ set + ( Math.random() * 3 | 0 ) ];

		if ( sound.isPlaying ) sound.stop();

		if ( target && sound.parent !== target ) {

			target.add( sound );

		}

		sound.setBuffer( buffer );

		let distanceScale = 1;
		if ( target && this.listener && isBot ) {

			distanceScale = botDistanceGain( _listenerPos.distanceTo( _targetPos ) );

		}

		const volume = THREE.MathUtils.clamp(
			remap( impactVelocity, 0, IMPACT_MAX_VELOCITY, 0.01, 1.0 ), 0.01, 1.0 );
		sound.setVolume( volume * this._sfxVolume * volumeScale * distanceScale );
		// Always reset — shared pool may have been last used by a bot or player.
		sound.setRefDistance( isBot ? BOT_REF_DISTANCE : REF_DISTANCE );

		// Variation on top of the seeded buffers: pitch jitter per hit,
		// tone tracks hit strength
		sound.setPlaybackRate( 0.9 + Math.random() * 0.2 );

		const brightness = THREE.MathUtils.clamp( impactVelocity / IMPACT_MAX_VELOCITY, 0, 1 );
		tone.frequency.value = ( 2500 + brightness * 9000 ) * ( 0.8 + Math.random() * 0.4 );

		if ( target && this.listener ) {

			this.listener.getWorldPosition( _listenerPos );
			target.getWorldPosition( _targetPos );
			const cutoff = distanceCutoff( _listenerPos.distanceTo( _targetPos ) );
			const distFilter = sound.getFilters?.()?.[ 0 ];
			if ( distFilter ) distFilter.frequency.value = cutoff;

		}

		sound.play();

		// Snap panner immediately (setValueAtTime) so the attack is localised
		// from the first sample — Three's linearRamp path is unreliable here.
		if ( this.listener.context.state === 'running' ) {

			syncPositionalAudio( sound, this.listener.context.currentTime );

		}

	}

}
