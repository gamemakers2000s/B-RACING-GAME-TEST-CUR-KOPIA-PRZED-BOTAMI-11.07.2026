import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { LightProbeGrid } from 'three/addons/lighting/LightProbeGrid.js';
import { createWorldSettings, createWorld, addBroadphaseLayer, addObjectLayer, enableCollision, registerAll, updateWorld, rigidBody, box, MotionType } from 'crashcat';
import { Vehicle, MAX_SPEED } from '../Vehicle.js';
import { Camera } from '../Camera.js';
import { Controls } from '../Controls.js';
import { buildTrack, decodeCells, computeSpawnPosition, computeTrackBounds, TRACK_CELLS } from '../Track.js';
import { loadTrackMap } from '../maps/TrackMap.js';
import { buildWallColliders, createSphereBody } from '../Physics.js';
import { SmokeTrails } from '../Particles.js';
import { DriftMarks } from '../DriftMarks.js';
import { GameAudio } from '../Audio.js';
import { LapTimer } from '../LapTimer.js';
import { ColorMapGLTFLoader } from '../Loader.js';
import { applyRuntimeDocumentFlags } from './RuntimeMode.js';
import { storageKey } from './RuntimeMode.js';
import { SeededRandom } from '../core/SeededRandom.js';
import { GameClock } from '../core/GameClock.js';
import { ErrorCollector } from '../debug/ErrorCollector.js';
import { DebugBridge } from '../debug/DebugBridge.js';
import { resolveQualityProfile, applyRendererQuality, applyShadowQuality } from '../rendering/QualitySettings.js';
import { PlayerPreferences } from '../settings/PlayerPreferences.js';
import { Speedometer } from '../ui/Speedometer.js';
import { SettingsMenu } from '../ui/SettingsMenu.js';
import { GhostCar } from '../GhostCar.js';
import { GhostRecorder, clearGhostRecording } from '../GhostRecorder.js';
import { GhostPlayer, practiceResetTime, PRACTICE_RESET_LEAD_SECONDS } from '../GhostPlayer.js';
import { clearMedalToast } from '../ui/MedalToast.js';
import { clearSplitToast } from '../ui/CheckpointToast.js';

const VEHICLE_SPHERE_RADIUS = 0.5;
// Vehicle's rolling steady state is 12.5 world units/s per linearSpeed unit.
// Keep this local so the frozen Vehicle API does not need a new export.
const WORLD_SPEED_PER_DRIVE_UNIT = 12.5;
const MAX_REVERSE_SPEED = MAX_SPEED / 3;
const MAX_GHOST_PLAYBACK_SPEED = MAX_SPEED * WORLD_SPEED_PER_DRIVE_UNIT;
const STOPPED_VEHICLE_INPUT = Object.freeze( { x: 0, z: 0, touchActive: false } );

export class GameApp {

	/**
	 * @param {{
	 *   runtime: ReturnType<typeof import('./RuntimeMode.js').parseRuntimeMode>,
	 *   platform?: import('../platform/PlatformAdapter.js').PlatformAdapter,
	 * }} options
	 */
	constructor( options ) {
		this.runtime = options.runtime;
		this.platform = options.platform ?? null;
		this.quality = resolveQualityProfile( this.runtime );
		this.ready = false;
		this.paused = false;
		this.destroyed = false;

		this.errors = new ErrorCollector();
		this.errors.attach();
		this.rng = new SeededRandom( this.runtime.seed );
		this.clock = new GameClock( {
			testMode: this.runtime.test,
			fixedStep: this.runtime.fixedStep,
		} );

		this.modelNames = [
			'vehicle-truck-yellow', 'vehicle-truck-green', 'vehicle-truck-purple', 'vehicle-truck-red',
			'track-straight', 'track-corner', 'track-bump', 'track-finish',
			'decoration-empty', 'decoration-forest', 'decoration-tents',
		];
		this.models = {};

		/** @type {THREE.WebGLRenderer | null} */
		this.renderer = null;
		/** @type {THREE.Scene | null} */
		this.scene = null;
		/** @type {import('../Camera.js').Camera | null} */
		this.camera = null;
		/** @type {import('../Vehicle.js').Vehicle | null} */
		this.vehicle = null;
		/** @type {import('../Controls.js').Controls | null} */
		this.controls = null;
		/** @type {import('../LapTimer.js').LapTimer | null} */
		this.lapTimer = null;
		/** @type {import('../settings/PlayerPreferences.js').PlayerPreferences | null} */
		this.preferences = null;
		/** @type {import('../ui/Speedometer.js').Speedometer | null} */
		this.speedometer = null;
		/** @type {import('../ui/SettingsMenu.js').SettingsMenu | null} */
		this.settingsMenu = null;
		/** @type {import('../GhostRecorder.js').GhostRecorder | null} */
		this.ghostRecorder = null;
		/** @type {import('../GhostPlayer.js').GhostPlayer | null} */
		this.ghostPlayer = null;
		/** @type {string | null} */
		this._ghostStorageKey = null;
		/** @type {import('../maps/TrackMap.js').TrackCheckpoint[]} */
		this.checkpoints = [];
		/** @type {string} */
		this.trackId = 'default';
		/** @type {HTMLButtonElement | null} */
		this._debugResetBestBtn = null;
		/** @type {import('crashcat').World | null} */
		this.world = null;
		/** @type {import('crashcat').RigidBodyHandle | null} */
		this.sphereBody = null;

		this._spawnState = { position: [ 3.5, 0.5, 5 ], angle: 0 };
		this._timer = new THREE.Timer();
		this._raf = 0;
		this._forward = new THREE.Vector3();
		this._camLead = new THREE.Vector3();
		this._debugBridge = null;
		this._vehicleContactCount = 0;
		this.customMapLoaded = false;
		this.trackCellCount = TRACK_CELLS.length;
		/** @type {boolean} */
		this._rKeyHeld = false;
		/** @type {{
		 *   approachTime: number,
		 *   pose: import('../GhostRecorder.js').GhostPose,
		 *   motion: { velocity: { x: number, y: number, z: number }, yawRate: number },
		 *   seed: import('../GhostRecorder.js').GhostPose[],
		 *   inputArmed: boolean,
		 * } | null} */
		this._practiceResetPending = null;

		/** @type {import('../Audio.js').GameAudio | null} */
		this.audio = null;
	}

	async init() {
		applyRuntimeDocumentFlags( this.runtime );

		this.renderer = new THREE.WebGLRenderer( { antialias: true, outputBufferType: THREE.HalfFloatType } );
		this.renderer.setSize( window.innerWidth, window.innerHeight );
		applyRendererQuality( this.renderer, this.quality );
		this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
		this.renderer.toneMappingExposure = 1.0;

		const bloomPass = new UnrealBloomPass( new THREE.Vector2( window.innerWidth, window.innerHeight ) );
		bloomPass.strength = 0.02;
		bloomPass.radius = 0.02;
		bloomPass.threshold = 0.5;
		this.renderer.setEffects( [ bloomPass ] );

		document.body.appendChild( this.renderer.domElement );

		this.scene = new THREE.Scene();
		this.scene.background = new THREE.Color( 0xadb2ba );
		this.scene.fog = new THREE.Fog( 0xadb2ba, 30, 55 );

		this.dirLight = new THREE.DirectionalLight( 0xffffff, 3 );
		this.dirLight.position.set( 11.4, 15, -5.3 );
		applyShadowQuality( this.dirLight, this.quality );
		this.dirLight.shadow.camera.near = 0.5;
		this.dirLight.shadow.camera.far = 60;
		this.dirLight.shadow.radius = 4;
		this.scene.add( this.dirLight );

		this.hemiLight = new THREE.HemisphereLight( 0xc8d8e8, 0x7a8a5a, 2 );
		this.hemiLight.position.copy( this.dirLight.position );
		this.scene.add( this.hemiLight );

		if ( ! this.runtime.test ) {
			window.addEventListener( 'resize', this._onResize );
		}

		registerAll();
		await this._loadModels();

		let customCells = null;
		let spawn = null;
		/** @type {import('../maps/TrackMap.js').TrackCheckpoint[]} */
		let checkpoints = [];
		this.trackId = this.runtime.trackId || 'default';

		if ( this.runtime.track ) {
			const trackMap = await loadTrackMap( this.runtime.track );
			if ( trackMap ) {
				customCells = trackMap.cells;
				checkpoints = trackMap.checkpoints;
				this.trackId = trackMap.id;
				spawn = computeSpawnPosition( customCells );
			} else {
				console.warn( `Unknown track "${ this.runtime.track }", using default track` );
			}
		} else if ( this.runtime.map ) {
			try {
				customCells = decodeCells( this.runtime.map );
				spawn = computeSpawnPosition( customCells );
			} catch ( err ) {
				this.errors.record( err );
				console.warn( 'Invalid map parameter, using default track' );
			}
		} else {
			const trackMap = await loadTrackMap( 'default' );
			if ( trackMap ) {
				customCells = trackMap.cells;
				checkpoints = trackMap.checkpoints;
				this.trackId = trackMap.id;
				spawn = computeSpawnPosition( customCells );
			}
		}

		this.checkpoints = checkpoints;

		if ( spawn ) {
			this._spawnState = {
				position: [ spawn.position[ 0 ], spawn.position[ 1 ], spawn.position[ 2 ] ],
				angle: spawn.angle,
			};
		}

		this.customMapLoaded = customCells !== null;
		this.trackCellCount = customCells?.length ?? TRACK_CELLS.length;
		this._vehicleContactCount = 0;

		const bounds = computeTrackBounds( customCells );
		const hw = bounds.halfWidth;
		const hd = bounds.halfDepth;
		const groundSize = Math.max( hw, hd ) * 2 + 20;

		const shadowExtent = Math.max( hw, hd ) + 10;
		this.dirLight.shadow.camera.left = - shadowExtent;
		this.dirLight.shadow.camera.right = shadowExtent;
		this.dirLight.shadow.camera.top = shadowExtent;
		this.dirLight.shadow.camera.bottom = - shadowExtent;
		this.dirLight.shadow.camera.updateProjectionMatrix();

		this.scene.fog.near = groundSize * 0.4;
		this.scene.fog.far = groundSize * 0.8;

		buildTrack( this.scene, this.models, customCells );

		const probeHeight = 6;
		const probes = new LightProbeGrid(
			hw * 2, probeHeight, hd * 2,
			Math.max( 4, Math.round( hw / 4 ) ),
			2,
			Math.max( 4, Math.round( hd / 4 ) ),
		);
		probes.position.set( bounds.centerX, probeHeight / 2, bounds.centerZ );
		if ( ! this.runtime.test ) {
			probes.bake( this.renderer, this.scene, { cubemapSize: 32, near: 0.1, far: groundSize } );
		}
		this.scene.add( probes );

		const worldSettings = createWorldSettings();
		worldSettings.gravity = [ 0, - 9.81, 0 ];

		const BPL_MOVING = addBroadphaseLayer( worldSettings );
		const BPL_STATIC = addBroadphaseLayer( worldSettings );
		const OL_MOVING = addObjectLayer( worldSettings, BPL_MOVING );
		const OL_STATIC = addObjectLayer( worldSettings, BPL_STATIC );

		enableCollision( worldSettings, OL_MOVING, OL_STATIC );
		enableCollision( worldSettings, OL_MOVING, OL_MOVING );

		this.world = createWorld( worldSettings );
		this.world._OL_MOVING = OL_MOVING;
		this.world._OL_STATIC = OL_STATIC;

		buildWallColliders( this.world, null, customCells );

		const roadHalf = groundSize / 2;
		rigidBody.create( this.world, {
			shape: box.create( { halfExtents: [ roadHalf, 0.01, roadHalf ] } ),
			motionType: MotionType.STATIC,
			objectLayer: OL_STATIC,
			position: [ bounds.centerX, - 0.125, bounds.centerZ ],
			friction: 5.0,
			restitution: 0.0,
		} );

		this.sphereBody = createSphereBody( this.world, this._spawnState.position );

		this.vehicle = new Vehicle();
		this.vehicle.rigidBody = this.sphereBody;
		this.vehicle.physicsWorld = this.world;
		this._applySpawnToVehicle();

		const vehicleGroup = this.vehicle.init( this.models[ 'vehicle-truck-yellow' ] );
		this.scene.add( vehicleGroup );
		this.dirLight.target = vehicleGroup;

		this.camera = new Camera();
		this.scene.add( this.camera.debug );

		this.controls = new Controls( { skipTouchUI: ! this.runtime.touchUi } );

		this.particles = new SmokeTrails( this.scene, {
			rng: this.runtime.test ? this.rng : null,
			poolSize: this.quality.particlePoolSize,
		} );
		this.driftMarks = new DriftMarks( this.scene, this.trackId, {
			storagePrefix: storageKey( this.runtime, 'driftMarks.' ),
			maxDriftSegments: this.quality.maxDriftSegments,
		} );

		if ( this.runtime.enableAudio ) {
			this.audio = new GameAudio();
			this.audio.init( this.camera.camera, vehicleGroup );
		}

		let preferenceStorage = null;
		try {
			preferenceStorage = window.localStorage;
		} catch { /* Preferences remain available in memory for this session. */ }

		this.preferences = new PlayerPreferences( {
			storage: preferenceStorage,
			speedUnitKey: storageKey( this.runtime, 'settings.speedUnit' ),
			ghostEnabledKey: storageKey( this.runtime, 'settings.ghostEnabled' ),
			splitToastsEnabledKey: storageKey( this.runtime, 'settings.splitToastsEnabled' ),
			splitToastsDockedKey: storageKey( this.runtime, 'settings.splitToastsDocked' ),
		} );

		this.lapTimer = new LapTimer( customCells, this.trackId, {
			storagePrefix: storageKey( this.runtime, 'bestLap.' ),
			checkpoints: this.checkpoints,
			splitsStoragePrefix: storageKey( this.runtime, 'splits.' ),
			getGhostSplits: () => this.ghostPlayer?.getSplits?.() ?? null,
			shouldShowSplitToasts: () => this.preferences?.getSplitToastsEnabled() ?? true,
			isSplitToastsDocked: () => this.preferences?.getSplitToastsDocked() ?? false,
		} );

		if ( this.lapTimer.enabled ) {
			const ghostModel = this.models[ 'vehicle-truck-purple' ]
				?? this.models[ 'vehicle-truck-red' ]
				?? this.models[ 'vehicle-truck-yellow' ];
			if ( ghostModel ) {
				const ghostCar = new GhostCar( this.scene, ghostModel );
				const ghostStorageKey = storageKey( this.runtime, 'ghost.' ) + this.trackId;
				this._ghostStorageKey = ghostStorageKey;
				this.ghostRecorder = new GhostRecorder( { storageKey: ghostStorageKey } );
				this.ghostPlayer = new GhostPlayer( {
					car: ghostCar,
					storageKey: ghostStorageKey,
					maxPlaybackSpeed: MAX_GHOST_PLAYBACK_SPEED,
				} );
			}
		}

		this.speedometer = new Speedometer( { preferences: this.preferences } );
		this.settingsMenu = new SettingsMenu( { preferences: this.preferences } );
		this.preferences.subscribeSettings( ( settings ) => {
			this._applyGhostSetting( settings.ghostEnabled );
		} );
		this._applyGhostSetting( this.preferences.getGhostEnabled() );

		this.contactListener = {
			onContactAdded: ( bodyA, bodyB ) => {
				if ( bodyA !== this.sphereBody && bodyB !== this.sphereBody ) return;
				this._vehicleContactCount ++;
				if ( ! this.audio ) return;
				this._forward.set( 0, 0, 1 ).applyQuaternion( this.vehicle.container.quaternion );
				this._forward.y = 0;
				this._forward.normalize();
				const impactVelocity = Math.abs( this.vehicle.modelVelocity.dot( this._forward ) );
				this.audio.playImpact( impactVelocity );
			},
		};

		this.ready = true;

		if ( this.runtime.enableDebugApi ) {
			this._debugBridge = new DebugBridge( this );
			window.__GAME_DEBUG__ = this._debugBridge;
			this._mountDebugResetBest();
		}

		window.__GAME_READY__ = true;
	}

	_mountDebugResetBest() {
		document.getElementById( 'debug-reset-best' )?.remove();
		const btn = document.createElement( 'button' );
		btn.type = 'button';
		btn.id = 'debug-reset-best';
		btn.className = 'debug-reset-best';
		btn.textContent = 'Reset best';
		btn.setAttribute( 'data-testid', 'debug-reset-best' );
		btn.addEventListener( 'click', () => {
			this.resetBestLap();
		} );
		document.body.appendChild( btn );
		this._debugResetBestBtn = btn;
	}

	/** Clear best lap, medals, and stored ghost (debug). */
	resetBestLap() {
		this._practiceResetPending = null;
		this.lapTimer?.clearBest();
		this.ghostRecorder?.reset();
		if ( this._ghostStorageKey ) clearGhostRecording( this._ghostStorageKey );
		this.ghostPlayer?.clear();
		// Keep recording the current lap so the next finish can still produce a ghost.
		if (
			this.preferences?.getGhostEnabled()
			&& this.lapTimer?.running
			&& this.ghostRecorder
			&& this.vehicle
		) {
			this.ghostRecorder.begin( this.vehicle );
		}
	}

	/**
	 * @param {boolean} enabled
	 */
	_applyGhostSetting( enabled ) {
		if ( ! enabled ) {
			this.ghostRecorder?.reset();
			this.ghostPlayer?.clear();
			return;
		}
		this.ghostPlayer?.reload();
		if ( this._practiceResetPending ) {
			this.ghostPlayer?.hide();
			return;
		}
		if ( this.lapTimer?.running && this.ghostRecorder && this.vehicle ) {
			if ( ! this.ghostRecorder.isActive() ) {
				this.ghostRecorder.begin( this.vehicle );
			}
		}
	}

	_isGhostEnabled() {
		return this.preferences?.getGhostEnabled() ?? true;
	}

	start() {
		if ( this.destroyed ) return;
		this.clock.start();
		if ( this.runtime.test ) return;
		this._timer.reset();
		this._raf = requestAnimationFrame( this._animate );
	}

	pause() {
		this.paused = true;
		this.clock.pause();
	}

	resume() {
		this.paused = false;
		this.clock.resume();
	}

	/**
	 * @param {number} seed
	 */
	setSeed( seed ) {
		this.runtime.seed = Number( seed ) | 0;
		this.rng.reset( this.runtime.seed );
	}

	restart() {
		const wasPaused = this.paused;

		this._practiceResetPending = null;
		this.pause();
		this.clock.stop();
		this.clock.reset();
		this.clock.start();
		this.rng.reset( this.runtime.seed );
		this.lapTimer.reset();
		this.ghostRecorder?.reset();
		this.ghostPlayer?.resetToStart();
		this.controls.clearTestInput();
		this.particles.clear();
		this.driftMarks.clear();
		this.speedometer?.reset();
		this.teleportToSpawn();

		if ( wasPaused ) {
			this.paused = true;
			this.clock.pause();
		} else {
			this.resume();
		}
	}

	teleportToSpawn() {
		this._practiceResetPending = null;
		this._applySpawnToVehicle();
		this._resetSphereBody();
	}

	/**
	 * R key: jump to PB ghost state 0.8s before finish (same pose + pace). No-op without usable PB.
	 */
	resetLapPractice() {
		if ( ! this.ready || this.destroyed || ! this.vehicle || ! this.lapTimer?.enabled ) return;
		if ( this.settingsMenu?.isOpen() ) return;

		const active = document.activeElement;
		if ( active && ( active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' ) ) {
			return;
		}

		if ( ! this.ghostPlayer?.hasRecording?.() ) return;

		const hotTime = practiceResetTime(
			this.ghostPlayer.getDuration() ?? 0,
			PRACTICE_RESET_LEAD_SECONDS,
		);
		if ( hotTime === null ) return;

		this._resetLapToGhostApproach( hotTime );
	}

	/**
	 * @param {number} approachTime
	 */
	_resetLapToGhostApproach( approachTime ) {
		const pose = this.ghostPlayer.sampleAt( approachTime );
		const motion = this.ghostPlayer.sampleMotionAt( approachTime );
		if ( ! pose || ! motion ) return;

		const stoppedMotion = {
			velocity: { x: 0, y: 0, z: 0 },
			yawRate: 0,
		};
		this._practiceResetPending = {
			approachTime,
			pose,
			motion,
			seed: this.ghostPlayer.getPosesUpTo( approachTime ),
			inputArmed: false,
		};

		this._applyPoseToVehicle( pose, stoppedMotion );
		this.lapTimer.softResetToStart();
		this.ghostRecorder?.reset();
		this.ghostPlayer.hide();
		clearSplitToast();
	}

	_startPendingPracticeReset() {
		const pending = this._practiceResetPending;
		if ( ! pending ) return;
		this._practiceResetPending = null;

		this._applyPoseToVehicle( pending.pose, pending.motion );
		this.lapTimer.armFinishApproach( pending.approachTime, {
			suppressLapToast: true,
		} );
		if ( this._isGhostEnabled() ) {
			this.ghostRecorder?.beginWithSeed( pending.seed );
			this.ghostPlayer?.syncToLapTime( pending.approachTime );
		} else {
			this.ghostRecorder?.reset();
			this.ghostPlayer?.hide();
		}
	}

	/**
	 * Teleport to a PB pose with a coherent rolling-sphere state. Linear velocity
	 * reproduces the recorded path, angular velocity supplies the matching no-slip
	 * roll, and linearSpeed only maintains the recorded forward pace.
	 * @param {import('../GhostRecorder.js').GhostPose} pose
	 * @param {{ velocity: { x: number, y: number, z: number }, yawRate: number }} motion
	 */
	_applyPoseToVehicle( pose, motion ) {
		const vehicle = this.vehicle;
		const sphereY = pose.y + VEHICLE_SPHERE_RADIUS;
		const velocity = motion.velocity;
		const forwardX = 2 * ( pose.qx * pose.qz + pose.qw * pose.qy );
		const forwardZ = 1 - 2 * ( pose.qx * pose.qx + pose.qy * pose.qy );
		const forwardLength = Math.hypot( forwardX, forwardZ );
		const forwardSpeed = forwardLength > 1e-4
			? ( velocity.x * forwardX + velocity.z * forwardZ ) / forwardLength
			: 0;
		const driveSpeed = THREE.MathUtils.clamp(
			forwardSpeed / WORLD_SPEED_PER_DRIVE_UNIT,
			- MAX_REVERSE_SPEED,
			MAX_SPEED,
		);
		const rollingAngularX = velocity.z / VEHICLE_SPHERE_RADIUS;
		const rollingAngularZ = - velocity.x / VEHICLE_SPHERE_RADIUS;

		vehicle.container.position.set( pose.x, pose.y, pose.z );
		vehicle.container.quaternion.set( pose.qx, pose.qy, pose.qz, pose.qw );
		vehicle.spherePos.set( pose.x, sphereY, pose.z );
		vehicle.sphereVel.set( velocity.x, velocity.y, velocity.z );
		vehicle.prevModelPos.copy( vehicle.container.position );

		vehicle.linearSpeed = driveSpeed;
		vehicle.angularSpeed = THREE.MathUtils.clamp( motion.yawRate, - 4, 4 );
		vehicle.acceleration = driveSpeed + 0.25 * driveSpeed * Math.abs( driveSpeed );
		vehicle.modelVelocity.set( velocity.x, velocity.y, velocity.z );
		vehicle.inputX = 0;
		vehicle.inputZ = 0;
		vehicle.driftIntensity = 0;

		if ( vehicle.bodyNode ) {
			vehicle.bodyNode.rotation.x = pose.bodyX;
			vehicle.bodyNode.rotation.z = pose.bodyZ;
			vehicle.bodyNode.position.y = 0.3;
		}

		if ( this.sphereBody && this.world ) {
			rigidBody.setPosition( this.world, this.sphereBody, [ pose.x, sphereY, pose.z ], false );
			rigidBody.clearForces( this.sphereBody );
			rigidBody.setLinearVelocity( this.world, this.sphereBody, [ velocity.x, velocity.y, velocity.z ] );
			rigidBody.setAngularVelocity( this.world, this.sphereBody, [ rollingAngularX, 0, rollingAngularZ ] );
		}
	}

	_pollPracticeResetKey() {
		const down = Boolean( this.controls?.keys?.KeyR );
		if ( down && ! this._rKeyHeld ) {
			this.resetLapPractice();
		}
		this._rKeyHeld = down;
	}

	_resetSphereBody() {
		if ( ! this.sphereBody || ! this.world ) return;

		const spawnPos = /** @type {import('crashcat').Vec3} */ ( [
			this._spawnState.position[ 0 ],
			this._spawnState.position[ 1 ],
			this._spawnState.position[ 2 ],
		] );

		rigidBody.remove( this.world, this.sphereBody );
		this.sphereBody = createSphereBody( this.world, spawnPos );
		this.vehicle.rigidBody = this.sphereBody;
		rigidBody.setLinearVelocity( this.world, this.sphereBody, [ 0, 0, 0 ] );
		rigidBody.setAngularVelocity( this.world, this.sphereBody, [ 0, 0, 0 ] );
		rigidBody.clearForces( this.sphereBody );
	}

	destroy() {
		this.destroyed = true;
		if ( this._raf ) cancelAnimationFrame( this._raf );
		window.removeEventListener( 'resize', this._onResize );
		this.controls?.destroy();
		this.controls = null;
		this.speedometer?.destroy();
		this.speedometer = null;
		this.settingsMenu?.destroy();
		this.settingsMenu = null;
		this.ghostPlayer?.dispose();
		this.ghostPlayer = null;
		this.ghostRecorder = null;
		this._ghostStorageKey = null;
		this.preferences?.destroy();
		this.preferences = null;
		this._debugResetBestBtn?.remove();
		this._debugResetBestBtn = null;
		clearMedalToast();
		clearSplitToast();
		this.errors.detach();
		if ( this.renderer?.domElement?.parentNode ) {
			this.renderer.domElement.remove();
		}
		if ( this._debugBridge ) {
			delete window.__GAME_DEBUG__;
		}
		this.ready = false;
		window.__GAME_READY__ = false;
	}

	/**
	 * @param {number} frames
	 */
	stepSimulation( frames = 1 ) {
		if ( this.paused ) return;
		const n = Math.max( 0, frames | 0 );
		try {
			for ( let i = 0; i < n; i ++ ) {
				this.clock.step( 1 );
				this._updateFrame( this.runtime.fixedStep );
			}
			if ( this.renderer && this.scene && this.camera ) {
				this.renderer.render( this.scene, this.camera.camera );
			}
		} catch ( error ) {
			this.errors.record( error );
			throw error;
		}
	}

	_onResize = () => {
		if ( ! this.renderer ) return;
		this.renderer.setSize( window.innerWidth, window.innerHeight );
		applyRendererQuality( this.renderer, this.quality );
	};

	_animate = () => {
		if ( this.destroyed ) return;
		this._raf = requestAnimationFrame( this._animate );
		if ( this.paused ) return;

		this._timer.update();
		const dt = this.clock.getNormalDelta( this._timer.getDelta() );
		this.clock.step( 1 );
		this._updateFrame( dt );
		this.renderer.render( this.scene, this.camera.camera );
	};

	_updateFrame( dt ) {
		this._pollPracticeResetKey();

		const input = this.controls.update();
		const hasInput = input.touchActive || Math.abs( input.x ) > 0.05 || Math.abs( input.z ) > 0.05;
		if ( this._practiceResetPending ) {
			if ( ! hasInput ) {
				this._practiceResetPending.inputArmed = true;
			} else if ( this._practiceResetPending.inputArmed ) {
				this._startPendingPracticeReset();
			}
		}
		const vehicleInput = this._practiceResetPending ? STOPPED_VEHICLE_INPUT : input;

		updateWorld( this.world, this.contactListener, dt );
		this.vehicle.update( dt, vehicleInput );
		this.speedometer?.update( dt, this.vehicle.sphereVel );

		this.dirLight.position.set(
			this.vehicle.spherePos.x + 11.4,
			15,
			this.vehicle.spherePos.z - 5.3
		);

		const mv = this.vehicle.modelVelocity;
		this._camLead.set( 0, 0, 1 ).applyQuaternion( this.vehicle.container.quaternion ).multiplyScalar( Math.sqrt( mv.x * mv.x + mv.z * mv.z ) );
		this.camera.update( dt, this.vehicle.spherePos, this._camLead );
		this.particles.update( dt, this.vehicle );
		this.driftMarks.update( dt, this.vehicle );

		if ( this.audio ) {
			this.audio.update( dt, this.vehicle.linearSpeed / MAX_SPEED, vehicleInput.z, this.vehicle.driftIntensity );
		}

		const lapHasInput = this._practiceResetPending ? false : hasInput;
		const lapResult = this.lapTimer.update( dt, this.vehicle.spherePos, lapHasInput );
		const ghostOn = this._isGhostEnabled();

		if ( ghostOn ) {
			if ( lapResult ) {
				this.ghostRecorder?.sample( this.vehicle, lapResult.lapTime );
				// Persist / swap ghost only on personal best — keep stored PB across sessions.
				if ( lapResult.isBest ) {
					const recording = this.ghostRecorder?.commit( lapResult.lapTime, {
						splits: lapResult.splits,
					} );
					if ( recording ) this.ghostPlayer?.setRecording( recording );
					else this.ghostPlayer?.reload();
				} else {
					this.ghostPlayer?.resetToStart();
				}
				// Anchor next lap at t = 0 with the finish-crossing pose immediately.
				this.ghostRecorder?.begin( this.vehicle );
			} else if ( this.lapTimer.running && this.ghostRecorder ) {
				// Heal: always record while the lap is running (covers missed start / resetBestLap).
				if ( ! this.ghostRecorder.isActive() ) {
					this.ghostRecorder.begin( this.vehicle );
				}
				this.ghostRecorder.sample( this.vehicle, this.lapTimer.currentLapTime );
			}

			if ( this._practiceResetPending ) {
				this.ghostPlayer?.hide();
			} else if ( this.lapTimer.running ) {
				if ( this.ghostPlayer?.isLapSynced() ) {
					this.ghostPlayer.syncToLapTime( this.lapTimer.currentLapTime );
				} else {
					this.ghostPlayer?.advance( dt );
				}
			} else {
				this.ghostPlayer?.resetToStart();
			}
		}
	}

	_applySpawnToVehicle() {
		const [ sx, sy, sz ] = this._spawnState.position;
		const angle = this._spawnState.angle;
		const vehicle = this.vehicle;

		vehicle.spherePos.set( sx, sy, sz );
		vehicle.sphereVel.set( 0, 0, 0 );
		vehicle.prevModelPos.set( sx, sy - 0.5, sz );
		vehicle.container.position.set( sx, sy - 0.5, sz );
		vehicle.container.rotation.set( 0, angle, 0 );
		vehicle.container.quaternion.setFromAxisAngle( new THREE.Vector3( 0, 1, 0 ), angle );
		vehicle.linearSpeed = 0;
		vehicle.angularSpeed = 0;
		vehicle.acceleration = 0;
		vehicle.modelVelocity.set( 0, 0, 0 );
		vehicle.inputX = 0;
		vehicle.inputZ = 0;
		vehicle.driftIntensity = 0;

		if ( vehicle.bodyNode ) {
			vehicle.bodyNode.rotation.set( 0, 0, 0 );
			vehicle.bodyNode.position.y = 0.3;
		}

		for ( const wheel of vehicle.wheels ) {
			wheel.rotation.set( 0, 0, 0 );
		}
	}

	async _loadModels() {
		/** @type {import('three/addons/loaders/GLTFLoader.js').GLTFLoader} */
		const loader = new ColorMapGLTFLoader();
		const promises = this.modelNames.map( ( name ) =>
			new Promise( ( resolve, reject ) => {
				loader.load( `models/${ name }.glb`, ( gltf ) => {
					const meshes = [];
					gltf.scene.traverse( ( child ) => {
						if ( child.isMesh ) {
							child.material.side = THREE.FrontSide;
							meshes.push( child );
						}
					} );
					if ( name.startsWith( 'vehicle-' ) ) {
						gltf.scene.scale.setScalar( 0.5 );
					}
					if ( meshes.length === 1 ) {
						const mesh = meshes[ 0 ];
						mesh.removeFromParent();
						this.models[ name ] = mesh;
					} else {
						this.models[ name ] = gltf.scene;
					}
					resolve( undefined );
				}, undefined, reject );
			} )
		);
		await Promise.all( promises );
	}

}
