import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { LightProbeGrid } from 'three/addons/lighting/LightProbeGrid.js';
import { createWorldSettings, createWorld, addBroadphaseLayer, addObjectLayer, enableCollision, registerAll, updateWorld, rigidBody, box, MotionType } from 'crashcat';
import { Vehicle, MAX_SPEED } from '../Vehicle.js';
import { Camera } from '../Camera.js';
import { Controls } from '../Controls.js';
import { buildTrack, decodeCells, computeSpawnPosition, computeTrackBounds, TRACK_CELLS } from '../Track.js';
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

		if ( this.runtime.map ) {
			try {
				customCells = decodeCells( this.runtime.map );
				spawn = computeSpawnPosition( customCells );
			} catch ( err ) {
				this.errors.record( err );
				console.warn( 'Invalid map parameter, using default track' );
			}
		}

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
		this.driftMarks = new DriftMarks( this.scene, this.runtime.map, {
			storagePrefix: storageKey( this.runtime, 'driftMarks.' ),
			maxDriftSegments: this.quality.maxDriftSegments,
		} );

		if ( this.runtime.enableAudio ) {
			this.audio = new GameAudio();
			this.audio.init( this.camera.camera, vehicleGroup );
		}

		this.lapTimer = new LapTimer( customCells, this.runtime.map, {
			storagePrefix: storageKey( this.runtime, 'bestLap.' ),
		} );

		let preferenceStorage = null;
		try {
			preferenceStorage = window.localStorage;
		} catch { /* The speed unit remains available in memory for this session. */ }

		this.preferences = new PlayerPreferences( {
			storage: preferenceStorage,
			speedUnitKey: storageKey( this.runtime, 'settings.speedUnit' ),
		} );
		this.speedometer = new Speedometer( { preferences: this.preferences } );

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
		}

		window.__GAME_READY__ = true;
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

		this.pause();
		this.clock.stop();
		this.clock.reset();
		this.clock.start();
		this.rng.reset( this.runtime.seed );
		this.lapTimer.reset();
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
		this._applySpawnToVehicle();
		this._resetSphereBody();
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
		this.preferences?.destroy();
		this.preferences = null;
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
		const input = this.controls.update();

		updateWorld( this.world, this.contactListener, dt );
		this.vehicle.update( dt, input );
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
			this.audio.update( dt, this.vehicle.linearSpeed / MAX_SPEED, input.z, this.vehicle.driftIntensity );
		}

		const hasInput = input.touchActive || Math.abs( input.x ) > 0.05 || Math.abs( input.z ) > 0.05;
		this.lapTimer.update( dt, this.vehicle.spherePos, hasInput );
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
