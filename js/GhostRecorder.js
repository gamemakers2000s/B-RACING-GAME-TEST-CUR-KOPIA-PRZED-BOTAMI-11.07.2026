const STORAGE_VERSION = 2;
const TIME_QUANTIZE = 10000;
const POS_QUANTIZE = 1000;
const QUAT_QUANTIZE = 10000;
const BODY_QUANTIZE = 1000;
const MAX_DURATION_SECONDS = 120;
const MAX_SAMPLES = MAX_DURATION_SECONDS * 120;

/**
 * @typedef {{
 *   t: number,
 *   x: number,
 *   y: number,
 *   z: number,
 *   qx: number,
 *   qy: number,
 *   qz: number,
 *   qw: number,
 *   bodyX: number,
 *   bodyZ: number,
 * }} GhostPose
 */

/**
 * @typedef {{
 *   v: number,
 *   lapTime: number,
 *   a: number[],
 *   d: number[],
 *   splits?: number[],
 * }} GhostRecording
 */

const CHANNELS = 10;

/**
 * Keep quaternion in the same hemisphere as the previous sample.
 * @param {GhostPose} pose
 * @param {GhostPose | null} prev
 */
function alignQuaternionHemisphere( pose, prev ) {
	if ( ! prev ) return;
	const dot = pose.qx * prev.qx + pose.qy * prev.qy + pose.qz * prev.qz + pose.qw * prev.qw;
	if ( dot < 0 ) {
		pose.qx = - pose.qx;
		pose.qy = - pose.qy;
		pose.qz = - pose.qz;
		pose.qw = - pose.qw;
	}
}

/**
 * @param {GhostPose} pose
 * @returns {number[]}
 */
function quantizePose( pose ) {
	return [
		Math.round( pose.t * TIME_QUANTIZE ),
		Math.round( pose.x * POS_QUANTIZE ),
		Math.round( pose.y * POS_QUANTIZE ),
		Math.round( pose.z * POS_QUANTIZE ),
		Math.round( pose.qx * QUAT_QUANTIZE ),
		Math.round( pose.qy * QUAT_QUANTIZE ),
		Math.round( pose.qz * QUAT_QUANTIZE ),
		Math.round( pose.qw * QUAT_QUANTIZE ),
		Math.round( pose.bodyX * BODY_QUANTIZE ),
		Math.round( pose.bodyZ * BODY_QUANTIZE ),
	];
}

/**
 * @param {number[]} q
 * @returns {GhostPose}
 */
function dequantizePose( q ) {
	return {
		t: q[ 0 ] / TIME_QUANTIZE,
		x: q[ 1 ] / POS_QUANTIZE,
		y: q[ 2 ] / POS_QUANTIZE,
		z: q[ 3 ] / POS_QUANTIZE,
		qx: q[ 4 ] / QUAT_QUANTIZE,
		qy: q[ 5 ] / QUAT_QUANTIZE,
		qz: q[ 6 ] / QUAT_QUANTIZE,
		qw: q[ 7 ] / QUAT_QUANTIZE,
		bodyX: q[ 8 ] / BODY_QUANTIZE,
		bodyZ: q[ 9 ] / BODY_QUANTIZE,
	};
}

/**
 * @param {GhostPose[]} poses
 * @param {{ lapTime: number, splits?: number[] }} meta
 * @returns {GhostRecording | null}
 */
export function encodeGhostRecording( poses, meta ) {
	if ( ! poses.length ) return null;

	const a = quantizePose( poses[ 0 ] );
	const d = [];
	const prev = a.slice();

	for ( let i = 1; i < poses.length; i ++ ) {
		const next = quantizePose( poses[ i ] );
		for ( let c = 0; c < CHANNELS; c ++ ) {
			d.push( next[ c ] - prev[ c ] );
			prev[ c ] = next[ c ];
		}
	}

	/** @type {GhostRecording} */
	const recording = {
		v: STORAGE_VERSION,
		lapTime: meta.lapTime,
		a,
		d,
	};
	if ( Array.isArray( meta.splits ) && meta.splits.length ) {
		recording.splits = meta.splits.map( ( t ) => Number( t ) ).filter( ( t ) => Number.isFinite( t ) );
	}
	return recording;
}

/**
 * @param {unknown} data
 * @returns {GhostPose[] | null}
 */
export function decodeGhostRecording( data ) {
	if ( ! data || typeof data !== 'object' ) return null;
	const rec = /** @type {Partial<GhostRecording>} */ ( data );
	if ( rec.v !== STORAGE_VERSION ) return null;
	if ( ! Array.isArray( rec.a ) || rec.a.length < CHANNELS ) return null;
	if ( ! Array.isArray( rec.d ) ) return null;
	if ( ( rec.d.length % CHANNELS ) !== 0 ) return null;

	const values = rec.a.slice();
	const poses = [ dequantizePose( values ) ];

	for ( let i = 0; i < rec.d.length; i += CHANNELS ) {
		for ( let c = 0; c < CHANNELS; c ++ ) {
			values[ c ] += rec.d[ i + c ];
		}
		poses.push( dequantizePose( values ) );
	}

	return poses;
}

/**
 * @param {string} key
 * @returns {GhostRecording | null}
 */
export function loadGhostRecording( key ) {
	try {
		const raw = localStorage.getItem( key );
		if ( ! raw ) return null;
		const parsed = JSON.parse( raw );
		if ( ! decodeGhostRecording( parsed ) ) return null;
		return /** @type {GhostRecording} */ ( parsed );
	} catch {
		return null;
	}
}

/**
 * @param {GhostRecording | null | undefined} candidate
 * @param {GhostRecording | null | undefined} existing
 * @returns {boolean}
 */
export function isBetterGhostRecording( candidate, existing ) {
	if ( ! candidate || ! Number.isFinite( candidate.lapTime ) || candidate.lapTime < 0 ) {
		return false;
	}
	if ( ! existing || ! Number.isFinite( existing.lapTime ) ) return true;
	return candidate.lapTime < existing.lapTime;
}

/**
 * @param {string} key
 * @param {GhostRecording} recording
 * @returns {boolean}
 */
export function saveGhostRecording( key, recording ) {
	try {
		localStorage.setItem( key, JSON.stringify( recording ) );
		return true;
	} catch {
		return false;
	}
}

/**
 * @param {string} key
 */
export function clearGhostRecording( key ) {
	try {
		localStorage.removeItem( key );
	} catch { /* ignore */ }
}

/**
 * Extract a ghost pose from the live vehicle at lap time `t`.
 * @param {{
 *   container: {
 *     position: { x: number, y: number, z: number },
 *     quaternion: { x: number, y: number, z: number, w: number },
 *   },
 *   bodyNode?: { rotation: { x: number, z: number } } | null,
 * }} vehicle
 * @param {number} t
 * @param {GhostPose | null} [prev]
 * @returns {GhostPose}
 */
export function captureVehiclePose( vehicle, t, prev = null ) {
	const q = vehicle.container.quaternion;
	const pose = {
		t,
		x: vehicle.container.position.x,
		y: vehicle.container.position.y,
		z: vehicle.container.position.z,
		qx: q.x,
		qy: q.y,
		qz: q.z,
		qw: q.w,
		bodyX: vehicle.bodyNode?.rotation.x ?? 0,
		bodyZ: vehicle.bodyNode?.rotation.z ?? 0,
	};
	alignQuaternionHemisphere( pose, prev );
	return pose;
}

export class GhostRecorder {

	/**
	 * @param {{ storageKey: string, maxSamples?: number }} options
	 */
	constructor( options ) {
		this.storageKey = options.storageKey;
		this.maxSamples = options.maxSamples ?? MAX_SAMPLES;
		/** @type {GhostPose[]} */
		this._poses = [];
		this._active = false;
	}

	isActive() {
		return this._active;
	}

	/**
	 * Start a new recording window. When `vehicle` is passed, immediately stores a t = 0 sample.
	 * @param {{
	 *   container: {
	 *     position: { x: number, y: number, z: number },
	 *     quaternion: { x: number, y: number, z: number, w: number },
	 *   },
	 *   bodyNode?: { rotation: { x: number, z: number } } | null,
	 * } | null} [vehicle]
	 */
	begin( vehicle = null ) {
		this._poses = [];
		this._active = true;
		if ( vehicle ) this.sample( vehicle, 0 );
	}

	/**
	 * Start recording with pre-seeded poses (practice reset mid-lap keeps early ghost path).
	 * @param {GhostPose[]} seedPoses
	 */
	beginWithSeed( seedPoses ) {
		this._poses = Array.isArray( seedPoses )
			? seedPoses.map( ( p ) => ( { ...p } ) )
			: [];
		this._active = true;
	}

	/**
	 * @param {{
	 *   container: {
	 *     position: { x: number, y: number, z: number },
	 *     quaternion: { x: number, y: number, z: number, w: number },
	 *   },
	 *   bodyNode?: { rotation: { x: number, z: number } } | null,
	 * }} vehicle
	 * @param {number} lapTime
	 */
	sample( vehicle, lapTime ) {
		if ( ! this._active ) return;
		if ( this._poses.length >= this.maxSamples ) return;
		if ( ! Number.isFinite( lapTime ) || lapTime < 0 ) return;

		const prev = this._poses.length ? this._poses[ this._poses.length - 1 ] : null;
		if ( prev && lapTime < prev.t ) return;
		if ( prev && lapTime === prev.t ) {
			// Replace same-timestamp sample with the latest pose.
			this._poses[ this._poses.length - 1 ] = captureVehiclePose( vehicle, lapTime, this._poses[ this._poses.length - 2 ] ?? null );
			return;
		}

		this._poses.push( captureVehiclePose( vehicle, lapTime, prev ) );
	}

	reset() {
		this._poses = [];
		this._active = false;
	}

	/**
	 * Encode the current samples and persist only if this lap beats the stored ghost.
	 * Returns the recording for in-memory playback even if localStorage write fails.
	 * @param {number} lapTime
	 * @param {{ splits?: number[] }} [options]
	 * @returns {GhostRecording | null}
	 */
	commit( lapTime, options = {} ) {
		this._active = false;
		const recording = encodeGhostRecording( this._poses, {
			lapTime,
			splits: options.splits,
		} );
		if ( ! recording ) return null;

		const existing = loadGhostRecording( this.storageKey );
		if ( ! isBetterGhostRecording( recording, existing ) ) return null;

		saveGhostRecording( this.storageKey, recording );
		return recording;
	}

}
