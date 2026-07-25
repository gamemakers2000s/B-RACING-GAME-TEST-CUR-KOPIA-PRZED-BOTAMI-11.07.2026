import { decodeGhostRecording, loadGhostRecording } from './GhostRecorder.js';

/**
 * @typedef {import('./GhostRecorder.js').GhostPose} GhostPose
 */

/**
 * @param {number} from
 * @param {number} to
 * @param {number} t
 */
function lerp( from, to, t ) {
	return from + ( to - from ) * t;
}

/**
 * @param {GhostPose} a
 * @param {GhostPose} b
 * @param {number} alpha
 * @returns {GhostPose}
 */
export function lerpPose( a, b, alpha ) {
	const ax = a.qx, ay = a.qy, az = a.qz, aw = a.qw;
	let bx = b.qx, by = b.qy, bz = b.qz, bw = b.qw;
	let dot = ax * bx + ay * by + az * bz + aw * bw;
	if ( dot < 0 ) {
		bx = - bx;
		by = - by;
		bz = - bz;
		bw = - bw;
		dot = - dot;
	}

	let qx, qy, qz, qw;
	if ( dot > 0.9995 ) {
		qx = lerp( ax, bx, alpha );
		qy = lerp( ay, by, alpha );
		qz = lerp( az, bz, alpha );
		qw = lerp( aw, bw, alpha );
		const inv = 1 / Math.hypot( qx, qy, qz, qw );
		qx *= inv;
		qy *= inv;
		qz *= inv;
		qw *= inv;
	} else {
		const theta = Math.acos( Math.min( 1, Math.max( - 1, dot ) ) );
		const sinTheta = Math.sin( theta );
		const w1 = Math.sin( ( 1 - alpha ) * theta ) / sinTheta;
		const w2 = Math.sin( alpha * theta ) / sinTheta;
		qx = ax * w1 + bx * w2;
		qy = ay * w1 + by * w2;
		qz = az * w1 + bz * w2;
		qw = aw * w1 + bw * w2;
	}

	return {
		t: lerp( a.t, b.t, alpha ),
		x: lerp( a.x, b.x, alpha ),
		y: lerp( a.y, b.y, alpha ),
		z: lerp( a.z, b.z, alpha ),
		qx,
		qy,
		qz,
		qw,
		bodyX: lerp( a.bodyX, b.bodyX, alpha ),
		bodyZ: lerp( a.bodyZ, b.bodyZ, alpha ),
	};
}

/**
 * Loop playhead into [0, duration).
 * @param {number} timeSeconds
 * @param {number} duration
 */
export function wrapPlayTime( timeSeconds, duration ) {
	if ( ! Number.isFinite( timeSeconds ) || timeSeconds < 0 ) return 0;
	if ( ! Number.isFinite( duration ) || duration <= 0 ) return 0;
	const wrapped = timeSeconds % duration;
	return wrapped < 0 ? wrapped + duration : wrapped;
}

/**
 * Binary-search + interpolate by absolute lap time.
 * @param {GhostPose[]} poses
 * @param {number} timeSeconds
 * @param {{ loop?: boolean }} [options]
 * @returns {GhostPose | null}
 */
export function samplePoseAtTime( poses, timeSeconds, options = {} ) {
	if ( ! poses.length || ! Number.isFinite( timeSeconds ) || timeSeconds < 0 ) return null;

	const last = poses[ poses.length - 1 ];
	const duration = last.t;
	const t = options.loop ? wrapPlayTime( timeSeconds, duration ) : timeSeconds;

	if ( ! options.loop && t >= last.t ) return { ...last };
	if ( t <= poses[ 0 ].t ) return { ...poses[ 0 ] };

	let lo = 0;
	let hi = poses.length - 1;
	while ( hi - lo > 1 ) {
		const mid = ( lo + hi ) >> 1;
		if ( poses[ mid ].t <= t ) lo = mid;
		else hi = mid;
	}

	const a = poses[ lo ];
	const b = poses[ hi ];
	const span = b.t - a.t;
	const alpha = span > 0 ? ( t - a.t ) / span : 0;
	return lerpPose( a, b, alpha );
}

/**
 * Limit an implausible recorded position jump while preserving normal PB poses exactly.
 * @param {GhostPose} previous
 * @param {GhostPose} desired
 * @param {number} elapsed
 * @param {number} maxSpeed
 * @returns {GhostPose}
 */
export function limitPoseTravelSpeed( previous, desired, elapsed, maxSpeed ) {
	if ( ! Number.isFinite( elapsed ) || elapsed <= 0 ) return { ...desired };
	if ( ! Number.isFinite( maxSpeed ) || maxSpeed <= 0 ) return { ...desired };

	const dx = desired.x - previous.x;
	const dz = desired.z - previous.z;
	const distance = Math.hypot( dx, dz );
	const maxDistance = maxSpeed * elapsed;
	if ( distance <= maxDistance || distance <= 1e-6 ) return { ...desired };

	const limited = lerpPose( previous, desired, maxDistance / distance );
	limited.t = desired.t;
	return limited;
}

/** Default seconds before PB finish for practice reset (R). */
export const PRACTICE_RESET_LEAD_SECONDS = 1;

export const PRACTICE_RESET_LEAD_MIN = 0.5;
export const PRACTICE_RESET_LEAD_MAX = 1;
export const PRACTICE_RESET_LEAD_STEP = 0.1;

/**
 * Clamp/quantize lead to 0.5..1.0 in steps of 0.1.
 * @param {unknown} value
 * @returns {number}
 */
export function normalizePracticeResetLead( value ) {
	if ( value === null || value === undefined || value === '' ) {
		return PRACTICE_RESET_LEAD_SECONDS;
	}
	const n = Number( value );
	if ( ! Number.isFinite( n ) ) return PRACTICE_RESET_LEAD_SECONDS;
	const stepped = Math.round( n / PRACTICE_RESET_LEAD_STEP ) * PRACTICE_RESET_LEAD_STEP;
	const clamped = Math.min( PRACTICE_RESET_LEAD_MAX, Math.max( PRACTICE_RESET_LEAD_MIN, stepped ) );
	return Math.round( clamped * 10 ) / 10;
}

/**
 * @param {number} lapTime
 * @param {number} [leadSeconds]
 * @returns {number | null} null when lap is too short for a hot approach
 */
export function practiceResetTime( lapTime, leadSeconds = PRACTICE_RESET_LEAD_SECONDS ) {
	const lead = normalizePracticeResetLead( leadSeconds );
	if ( ! Number.isFinite( lapTime ) || lapTime <= lead ) return null;
	return lapTime - lead;
}

/**
 * Estimate local PB motion from a short symmetric window around a lap time.
 * Averaging pose deltas filters per-frame physics jitter without changing the
 * lap-synced pose used by the ghost itself.
 * @param {GhostPose[]} poses
 * @param {number} timeSeconds
 * @param {number} [sampleRadiusSeconds]
 * @returns {{ velocity: { x: number, y: number, z: number }, yawRate: number } | null}
 */
export function estimatePoseMotionAtTime( poses, timeSeconds, sampleRadiusSeconds = 0.1 ) {
	if ( poses.length < 2 || ! Number.isFinite( timeSeconds ) ) return null;

	const firstTime = poses[ 0 ].t;
	const lastTime = poses[ poses.length - 1 ].t;
	const radius = Number.isFinite( sampleRadiusSeconds )
		? Math.max( 0.001, sampleRadiusSeconds )
		: 0.1;
	const fromTime = Math.max( firstTime, timeSeconds - radius );
	const toTime = Math.min( lastTime, timeSeconds + radius );
	const span = toTime - fromTime;
	if ( span <= 1e-4 ) return null;

	const from = samplePoseAtTime( poses, fromTime, { loop: false } );
	const to = samplePoseAtTime( poses, toTime, { loop: false } );
	if ( ! from || ! to ) return null;

	const fromHeading = poseHeading( from );
	const toHeading = poseHeading( to );
	let headingDelta = toHeading - fromHeading;
	while ( headingDelta > Math.PI ) headingDelta -= Math.PI * 2;
	while ( headingDelta < - Math.PI ) headingDelta += Math.PI * 2;

	return {
		velocity: {
			x: ( to.x - from.x ) / span,
			y: ( to.y - from.y ) / span,
			z: ( to.z - from.z ) / span,
		},
		yawRate: headingDelta / span,
	};
}

/**
 * Heading of the pose's local +Z axis projected onto the ground plane.
 * @param {GhostPose} pose
 */
function poseHeading( pose ) {
	const forwardX = 2 * ( pose.qx * pose.qz + pose.qw * pose.qy );
	const forwardZ = 1 - 2 * ( pose.qx * pose.qx + pose.qy * pose.qy );
	return Math.atan2( forwardX, forwardZ );
}

export class GhostPlayer {

	/**
	 * @param {{
	 *   car: import('./GhostCar.js').GhostCar,
	 *   storageKey: string,
	 *   maxPlaybackSpeed?: number,
	 * }} options
	 */
	constructor( options ) {
		this.car = options.car;
		this.storageKey = options.storageKey;
		this.maxPlaybackSpeed = Number.isFinite( options.maxPlaybackSpeed )
			? Math.max( 0, options.maxPlaybackSpeed )
			: Infinity;
		/** @type {GhostPose[]} */
		this._poses = [];
		this._duration = 0;
		this._playTime = 0;
		/** @type {GhostPose | null} */
		this._displayPose = null;
		/** @type {number[]} */
		this._splits = [];
		/** @type {'lap' | 'free'} */
		this._syncMode = 'lap';
		this.reload();
	}

	hasRecording() {
		return this._poses.length > 0;
	}

	getDuration() {
		return this._duration;
	}

	/**
	 * @param {number} timeSeconds
	 * @returns {GhostPose | null}
	 */
	sampleAt( timeSeconds ) {
		return samplePoseAtTime( this._poses, timeSeconds, { loop: false } );
	}

	/**
	 * @param {number} timeSeconds
	 * @returns {{ velocity: { x: number, y: number, z: number }, yawRate: number } | null}
	 */
	sampleMotionAt( timeSeconds ) {
		const motion = estimatePoseMotionAtTime( this._poses, timeSeconds );
		if ( ! motion ) return null;

		const speed = Math.hypot( motion.velocity.x, motion.velocity.z );
		if ( speed <= this.maxPlaybackSpeed || speed <= 1e-6 ) return motion;

		const scale = this.maxPlaybackSpeed / speed;
		return {
			velocity: {
				x: motion.velocity.x * scale,
				y: motion.velocity.y,
				z: motion.velocity.z * scale,
			},
			yawRate: motion.yawRate,
		};
	}

	/**
	 * Poses from the start of the recording up to `timeSeconds` (inclusive sample).
	 * @param {number} timeSeconds
	 * @returns {GhostPose[]}
	 */
	getPosesUpTo( timeSeconds ) {
		if ( ! this._poses.length || ! Number.isFinite( timeSeconds ) ) return [];
		const t = Math.max( 0, timeSeconds );
		/** @type {GhostPose[]} */
		const out = [];
		for ( const pose of this._poses ) {
			if ( pose.t > t ) break;
			out.push( { ...pose } );
		}
		const at = samplePoseAtTime( this._poses, t, { loop: false } );
		if ( at && ( ! out.length || out[ out.length - 1 ].t < at.t - 1e-4 ) ) {
			out.push( at );
		} else if ( at && out.length ) {
			out[ out.length - 1 ] = at;
		}
		return out;
	}

	/** @returns {number[] | null} */
	getSplits() {
		return this._splits.length ? this._splits.slice() : null;
	}

	getPlayTime() {
		return this._playTime;
	}

	getSyncMode() {
		return this._syncMode;
	}

	isLapSynced() {
		return this._syncMode === 'lap';
	}

	/** Hide the visual without dropping the loaded PB or changing its playhead. */
	hide() {
		this.car.setVisible( false );
	}

	/** Drop the current ghost immediately (used before swapping in a new PB). */
	clear() {
		this._poses = [];
		this._duration = 0;
		this._playTime = 0;
		this._displayPose = null;
		this._splits = [];
		this._syncMode = 'lap';
		this.car.setVisible( false );
	}

	reload() {
		const recording = loadGhostRecording( this.storageKey );
		if ( ! recording ) {
			this.clear();
			return;
		}

		this.setRecording( recording );
	}

	/**
	 * Replace the active ghost with a new recording and restart lap-synced at t = 0.
	 * @param {import('./GhostRecorder.js').GhostRecording | null | undefined} recording
	 */
	setRecording( recording ) {
		this.clear();
		if ( ! recording ) return;

		const poses = decodeGhostRecording( recording );
		if ( ! poses?.length ) return;

		this._poses = poses;
		this._duration = poses[ poses.length - 1 ].t;
		this._splits = Array.isArray( recording.splits ) ? recording.splits.slice() : [];
		this._syncMode = 'lap';
		this.resetToStart();
	}

	resetToStart() {
		this._playTime = 0;
		this._syncMode = 'lap';
		if ( ! this._poses.length ) {
			this.car.setVisible( false );
			return;
		}
		// Always use recording start (poses[0]) — preserves best-lap entry speed/pose.
		this._displayPose = { ...this._poses[ 0 ] };
		this.car.setPose( this._displayPose );
		this.car.setVisible( true );
	}

	/**
	 * Lap-synced playback: ghost follows the player's current lap time.
	 * @param {number} lapTimeSeconds
	 */
	syncToLapTime( lapTimeSeconds ) {
		if ( ! this._poses.length ) {
			this.car.setVisible( false );
			return;
		}

		const previousTime = this._playTime;
		const t = Number.isFinite( lapTimeSeconds ) ? Math.max( 0, lapTimeSeconds ) : 0;
		this._playTime = t;
		this._syncMode = 'lap';

		const desiredPose = samplePoseAtTime( this._poses, t, { loop: false } );
		if ( ! desiredPose ) {
			this.car.setVisible( false );
			return;
		}

		const elapsed = t - previousTime;
		const isContinuousStep = elapsed > 0 && elapsed <= 0.25;
		const pose = this._displayPose && isContinuousStep
			? limitPoseTravelSpeed( this._displayPose, desiredPose, elapsed, this.maxPlaybackSpeed )
			: desiredPose;
		this._displayPose = { ...pose };
		this.car.setPose( pose );
		this.car.setVisible( true );
	}

	/**
	 * Free-run clock with looping (fallback).
	 * @param {number} dt
	 */
	advance( dt ) {
		if ( ! this._poses.length ) {
			this.car.setVisible( false );
			return;
		}

		const safeDt = Number.isFinite( dt ) ? Math.max( 0, dt ) : 0;
		this._playTime += safeDt;
		this._syncMode = 'free';

		const pose = samplePoseAtTime( this._poses, this._playTime, { loop: true } );
		if ( ! pose ) {
			this.car.setVisible( false );
			return;
		}

		this._displayPose = { ...pose };
		this.car.setPose( this._displayPose );
		this.car.setVisible( true );
	}

	dispose() {
		this.car?.dispose();
		this.car = null;
		this._poses = [];
		this._duration = 0;
		this._playTime = 0;
		this._displayPose = null;
		this._syncMode = 'lap';
	}

}
