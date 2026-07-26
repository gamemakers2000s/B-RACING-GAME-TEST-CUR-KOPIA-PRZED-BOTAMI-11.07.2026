import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { LightProbeGrid } from 'three/addons/lighting/LightProbeGrid.js';
import { createWorldSettings, createWorld, addBroadphaseLayer, addObjectLayer, enableCollision, registerAll, updateWorld, rigidBody, box, MotionType } from 'crashcat';
import { MAX_SPEED } from '../Vehicle.js';
import { Camera } from '../Camera.js';
import { Controls } from '../Controls.js';
import { buildTrack, decodeCells, computeSpawnPosition, computeTrackBounds, TRACK_CELLS } from '../Track.js';
import { loadTrackMapResult, validateTrackMap } from '../maps/TrackMap.js';
import { buildWallColliders } from '../Physics.js';
import { SmokeTrails } from '../Particles.js';
import { DriftMarks } from '../DriftMarks.js';
import { GameAudio } from '../Audio.js';
import { LapTimer } from '../LapTimer.js';
import { ColorMapGLTFLoader } from '../Loader.js';
import { applyRuntimeDocumentFlags, storageKey, buildTrackHref, shouldShowLobbyAtBoot } from './RuntimeMode.js';
import { SeededRandom } from '../core/SeededRandom.js';
import { GameClock } from '../core/GameClock.js';
import { ErrorCollector } from '../debug/ErrorCollector.js';
import { DebugBridge } from '../debug/DebugBridge.js';
import { stampModelId } from '../debug/ModelGeometryStats.js';
import {
	resolveQualityProfile,
	applyRendererQuality,
	applyShadowQuality,
	getQualityProfile,
	applyReduceResolutionCap,
} from '../rendering/QualitySettings.js';
import { hasExplicitRuntimeQuality } from '../settings/GraphicsQuality.js';
import { PlayerPreferences } from '../settings/PlayerPreferences.js';
import { PLAYER_VEHICLES } from '../settings/PlayerVehicles.js';
import { Speedometer } from '../ui/Speedometer.js';
import { PerfOverlay } from '../ui/PerfOverlay.js';
import { SettingsMenu } from '../ui/SettingsMenu.js';
import { MuteToggle } from '../ui/MuteToggle.js';
import { PauseMenu } from '../ui/PauseMenu.js';
import { ControlHint } from '../ui/ControlHint.js';
import { GhostCar } from '../GhostCar.js';
import { GhostRecorder, clearGhostRecording } from '../GhostRecorder.js';
import { GhostPlayer, practiceResetTime, PRACTICE_RESET_LEAD_SECONDS } from '../GhostPlayer.js';
import { clearMedalToast } from '../ui/MedalToast.js';
import { clearSplitToast } from '../ui/CheckpointToast.js';
import { clearPracticeResetFx, playPracticeResetFx } from '../ui/PracticeResetFx.js';
import {
	PracticeResetCountdown,
	clearPracticeResetCountdown,
} from '../ui/PracticeResetCountdown.js';
import { PlayerDriver } from '../drivers/PlayerDriver.js';
import { VehicleFactory } from '../vehicles/VehicleFactory.js';
import { VehicleRegistry } from '../vehicles/VehicleRegistry.js';
import { PLAYER_VEHICLE_ID } from '../ai/config/BotConstants.js';
import { createBotConfig } from '../ai/config/BotConfig.js';
import { buildTrackNavigation, TrackNavigationError } from '../ai/track/TrackNavigationBuilder.js';
import { BotManager } from '../ai/BotManager.js';
import { BotDebugRenderer } from '../ai/debug/BotDebugRenderer.js';
import {
	GAME_MODES,
	DEFAULT_RACE_OPPONENTS,
	normalizeGameMode,
	normalizeRaceLaps,
	resolveOpponentsForMode,
} from '../race/GameMode.js';
import { RaceSession } from '../race/RaceSession.js';
import { labelForVehicleId } from '../race/RaceLabels.js';
import { isRaceMedalWin, recordRaceWin } from '../RaceMedals.js';
import { RaceHud } from '../ui/RaceHud.js';
import { RaceNameplates } from '../ui/RaceNameplates.js';
import { RaceResultsOverlay } from '../ui/RaceResultsOverlay.js';
import { SprintResultsOverlay } from '../ui/SprintResultsOverlay.js';
import { Minimap } from '../ui/Minimap.js';
import { Lobby } from '../ui/lobby/Lobby.js';
import { CampaignResultsOverlay } from '../ui/campaign/CampaignResultsOverlay.js';
import { CampaignStore } from '../campaign/CampaignStore.js';
import { CampaignManager } from '../campaign/CampaignManager.js';
import {
	CAMPAIGN_DRIVER_IDS,
	CAMPAIGN_POST_PLAYER_FINISH_SECONDS,
} from '../campaign/CampaignConstants.js';
import { campaignLabelForDriverId } from '../campaign/CampaignDrivers.js';
import { buildCampaignRoundHref } from '../campaign/CampaignRuntime.js';
import { TrackMapLoadError } from '../ui/TrackErrorScreen.js';

const VEHICLE_SPHERE_RADIUS = 0.5;
const PLAYER_VEHICLE_MODEL_IDS = PLAYER_VEHICLES.map( ( vehicle ) => vehicle.id );
// Vehicle's rolling steady state is 12.5 world units/s per linearSpeed unit.
// Keep this local so the frozen Vehicle API does not need a new export.
const WORLD_SPEED_PER_DRIVE_UNIT = 12.5;
const MAX_REVERSE_SPEED = MAX_SPEED / 3;
const MAX_GHOST_PLAYBACK_SPEED = MAX_SPEED * WORLD_SPEED_PER_DRIVE_UNIT;

export class GameApp {

	/**
	 * @param {{
	 *   runtime: ReturnType<typeof import('./RuntimeMode.js').parseRuntimeMode> & {campaignContext?: any,campaignBootTarget?: string|null,campaignError?: string|null},
	 *   platform?: import('../platform/PlatformAdapter.js').PlatformAdapter,
	 *   fullscreenToggle?: import('../ui/FullscreenToggle.js').FullscreenToggle | null,
	 * }} options
	 */
	constructor( options ) {
		this.runtime = options.runtime;
		this.campaignContext = this.runtime.campaignContext ?? null;
		/** @type {CampaignStore | null} */
		this.campaignStore = null;
		/** @type {CampaignManager | null} */
		this.campaignManager = null;
		/** @type {CampaignResultsOverlay | null} */
		this.campaignResults = null;
		this._campaignResultCommitted = false;
		this._campaignResultSnapshot = null;
		this._campaignPlayerInputLocked = false;
		this.platform = options.platform ?? null;
		this.fullscreenToggle = options.fullscreenToggle ?? null;
		this.quality = resolveQualityProfile( this.runtime );
		this.ready = false;
		this.paused = false;
		this.destroyed = false;

		this.errors = new ErrorCollector();
		this.errors.attach();
		this.seed = this.runtime.seed;
		this.botSeed = this.runtime.botSeed;
		this.rng = new SeededRandom( this.seed );
		this.clock = new GameClock( {
			testMode: this.runtime.test,
			fixedStep: this.runtime.fixedStep,
		} );

		this.modelNames = [
			...PLAYER_VEHICLE_MODEL_IDS,
			'track-straight', 'track-corner', 'track-bump', 'track-finish',
			'track-straight-alt', 'track-corner-alt', 'track-bump-alt', 'track-finish-alt',
			'track-tents-alt',
			'decoration-empty', 'decoration-empty-alt',
			'decoration-forest', 'decoration-forest-ground',
			'decoration-forest-trees-classic', 'decoration-forest-trees-alt',
			'decoration-forest-trees-classic-lod', 'decoration-forest-trees-alt-lod',
			'decoration-tents', 'decoration-tents-alt',
			'tree-alt',
		];
		this.models = {};
		this._proceduralModelCount = 0;

		/** @type {THREE.WebGLRenderer | null} */
		this.renderer = null;
		/** @type {THREE.Scene | null} */
		this.scene = null;
		/** @type {import('../rendering/ForestLod.js').ForestLod | null} */
		this._forestLod = null;
		/** @type {import('../Camera.js').Camera | null} */
		this.camera = null;
		/** @type {import('../Vehicle.js').Vehicle | null} */
		this.vehicle = null;
		/** @type {import('../vehicles/VehicleEntity.js').VehicleEntity | null} */
		this.playerEntity = null;
		/** @type {VehicleRegistry | null} */
		this.vehicleRegistry = null;
		/** @type {VehicleFactory | null} */
		this.vehicleFactory = null;
		/** @type {BotManager | null} */
		this.botManager = null;
		/** @type {BotDebugRenderer | null} */
		this.botDebugRenderer = null;
		/** @type {import('../ai/track/TrackNavigationModel.js').TrackNavigationModel | null} */
		this.trackNavigation = null;
		/** @type {TrackNavigationError | null} */
		this.botNavigationError = null;
		this._activeBotConfig = createBotConfig( this.runtime.botConfig );
		/** @type {import('../race/GameMode.js').GameModeId} */
		this._activeGameMode = GAME_MODES.SOLO;
		this._activeRaceLaps = 3;
		/** @type {RaceSession | null} */
		this.raceSession = null;
		/** @type {RaceHud | null} */
		this.raceHud = null;
		/** @type {RaceNameplates | null} */
		this.raceNameplates = null;
		/** @type {RaceResultsOverlay | null} */
		this.raceResults = null;
		/** @type {SprintResultsOverlay | null} */
		this.sprintResults = null;
		/** @type {Minimap | null} */
		this.minimap = null;
		/** True only when opening the minimap legend paused a running game. */
		this._minimapPauseOwned = false;
		/** @type {Lobby | null} */
		this.lobby = null;
		/** True while the boot-time lobby holds the game paused. */
		this._lobbyAtBoot = false;
		/** @type {{ text: string, error?: boolean }} */
		this._botStatus = { text: '' };
		/** @type {((event: KeyboardEvent) => void) | null} */
		this._onEscKeyDown = null;
		/** @type {import('../Controls.js').Controls | null} */
		this.controls = null;
		/** @type {import('../LapTimer.js').LapTimer | null} */
		this.lapTimer = null;
		/** @type {import('../settings/PlayerPreferences.js').PlayerPreferences | null} */
		this.preferences = null;
		/** @type {import('../ui/Speedometer.js').Speedometer | null} */
		this.speedometer = null;
		/** @type {import('../ui/PerfOverlay.js').PerfOverlay | null} */
		this.perfOverlay = null;
		/** @type {import('../ui/SettingsMenu.js').SettingsMenu | null} */
		this.settingsMenu = null;
		/** @type {MuteToggle | null} */
		this.muteToggle = null;
		/** @type {PauseMenu | null} */
		this.pauseMenu = null;
		/** @type {ControlHint | null} */
		this.controlHint = null;
		/** @type {HTMLButtonElement | null} */
		this._lapResetBtn = null;
		/** @type {string | null} */
		this._playerVehicleId = null;
		/** @type {string | null} */
		this._forestTreesId = null;
		/** @type {import('../Track.js').GridCell[] | null} */
		this._trackCustomCells = null;
		/** @type {import('../GhostRecorder.js').GhostRecorder | null} */
		this.ghostRecorder = null;
		/** @type {import('../GhostPlayer.js').GhostPlayer | null} */
		this.ghostPlayer = null;
		/** @type {string | null} */
		this._ghostStorageKey = null;
		/** @type {boolean | null} */
		this._ghostSettingEnabled = null;
		this._tireMarksEnabled = true;
		this._smokeVfxEnabled = true;
		/** @type {import('../maps/TrackMap.js').TrackCheckpoint[]} */
		this.checkpoints = [];
		/** @type {string} */
		this.trackId = 'default';
		/** @type {'circuit' | 'point-to-point'} */
		this.trackLayout = 'circuit';
		this._sprintFinished = false;
		/** @type {import('crashcat').World | null} */
		this.world = null;
		/** @type {import('crashcat').RigidBodyHandle | null} */
		this.sphereBody = null;

		/** @type {{ position: [number, number, number], angle: number }} */
		this._spawnState = { position: [ 3.5, 0.5, 5 ], angle: 0 };
		this._timer = new THREE.Timer();
		this._raf = 0;
		this._forward = new THREE.Vector3();
		this._minimapForward = new THREE.Vector3();
		/** Reused vehicle snapshots for minimap updates (avoids per-frame `.map` alloc). */
		this._minimapVehicleBuffer = [];
		/** Accumulator for throttling minimap DOM/SVG updates (15/30/60 Hz by quality). */
		this._minimapUpdateAccum = 0;
		this._camLead = new THREE.Vector3();
		this._debugBridge = null;
		this._vehicleContactCount = 0;
		this.customMapLoaded = false;
		this.trackCellCount = TRACK_CELLS.length;
		/** @type {boolean} */
		this._rKeyHeld = false;
		/** @type {PracticeResetCountdown | null} */
		this._practiceCountdown = null;
		this._practiceCountdownHold = false;
		/** Race-mode grid start 3-2-1 hold (reuses PracticeResetCountdown overlay). */
		this._raceStartHold = false;
		/** @type {{
		 *   approachTime: number,
		 *   pose: import('../GhostRecorder.js').GhostPose,
		 *   motion: { velocity: { x: number, y: number, z: number }, yawRate: number },
		 *   seed: import('../GhostRecorder.js').GhostPose[],
		 * } | null} */
		this._practiceResetPending = null;

		/** @type {import('../Audio.js').GameAudio | null} */
		this.audio = null;
	}

	async init() {
		applyRuntimeDocumentFlags( this.runtime );

		let preferenceStorage = null;
		try {
			preferenceStorage = window.localStorage;
		} catch { /* Preferences remain available in memory for this session. */ }

		this.campaignStore = new CampaignStore( {
			storage: preferenceStorage,
			namespace: this.runtime.storageNamespace,
		} );
		this.campaignManager = new CampaignManager( { store: this.campaignStore } );
		if ( this.campaignContext ) this.campaignManager.activeSlotId = this.campaignContext.slotId;

		this.preferences = new PlayerPreferences( {
			storage: preferenceStorage,
			speedUnitKey: storageKey( this.runtime, 'settings.speedUnit' ),
			ghostEnabledKey: storageKey( this.runtime, 'settings.ghostEnabled' ),
			splitToastsEnabledKey: storageKey( this.runtime, 'settings.splitToastsEnabled' ),
			splitToastsDockedKey: storageKey( this.runtime, 'settings.splitToastsDocked' ),
			practiceResetLeadKey: storageKey( this.runtime, 'settings.practiceResetLead' ),
			practiceResetFxEnabledKey: storageKey( this.runtime, 'settings.practiceResetFxEnabled' ),
			practiceResetCountdownEnabledKey: storageKey( this.runtime, 'settings.practiceResetCountdownEnabled' ),
			playerVehicleKey: storageKey( this.runtime, 'settings.playerVehicle' ),
			forestTreesKey: storageKey( this.runtime, 'settings.forestTrees' ),
			graphicsQualityKey: storageKey( this.runtime, 'settings.graphicsQuality' ),
			audioMutedKey: storageKey( this.runtime, 'settings.audioMuted' ),
			masterVolumeKey: storageKey( this.runtime, 'settings.masterVolume' ),
			sfxVolumeKey: storageKey( this.runtime, 'settings.sfxVolume' ),
			engineVolumeKey: storageKey( this.runtime, 'settings.engineVolume' ),
			botAudioVolumeKey: storageKey( this.runtime, 'settings.botAudioVolume' ),
			perfDetailsEnabledKey: storageKey( this.runtime, 'settings.perfDetailsEnabled' ),
			reduceResolutionKey: storageKey( this.runtime, 'settings.reduceResolution' ),
			tireMarksEnabledKey: storageKey( this.runtime, 'settings.tireMarksEnabled' ),
			smokeVfxEnabledKey: storageKey( this.runtime, 'settings.smokeVfxEnabled' ),
			botOpponentsKey: storageKey( this.runtime, 'settings.botOpponents' ),
			botDifficultyKey: storageKey( this.runtime, 'settings.botDifficulty' ),
			gameModeKey: storageKey( this.runtime, 'settings.gameMode' ),
			raceLapsKey: storageKey( this.runtime, 'settings.raceLaps' ),
		} );
		this._applyGraphicsQuality( this.preferences.getGraphicsQuality() );

		this.renderer = new THREE.WebGLRenderer( {
			antialias: this.quality.antialias,
			outputBufferType: THREE.HalfFloatType,
		} );
		this.renderer.setSize( window.innerWidth, window.innerHeight );
		applyRendererQuality( this.renderer, this.quality );
		this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
		this.renderer.toneMappingExposure = 1.0;
		// Bloom/post-FX call render() multiple times; accumulate per-frame stats manually.
		this.renderer.info.autoReset = false;

		const bloomPass = new UnrealBloomPass( new THREE.Vector2( window.innerWidth, window.innerHeight ) );
		bloomPass.strength = 0.02;
		bloomPass.radius = 0.02;
		bloomPass.threshold = 0.5;
		this._bloomPass = bloomPass;
		this._applyBloomEffects();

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

		/** @type {import('../Track.js').GridCell[]} */
		let customCells;
		let spawn = null;
		/** @type {import('../maps/TrackMap.js').TrackCheckpoint[]} */
		let checkpoints;
		this.trackId = this.runtime.trackId || 'default';

		if ( this.runtime.track ) {
			const result = await loadTrackMapResult( this.runtime.track );
			if ( ! result.ok || ! result.map ) {
				throw new TrackMapLoadError( this.runtime.track, result.validation.errors );
			}
			customCells = result.map.cells;
			checkpoints = result.map.checkpoints;
			this.trackId = result.map.id;
			this.trackLayout = result.map.layout;
		} else if ( this.runtime.map ) {
			try {
				const decoded = decodeCells( this.runtime.map );
				const validation = validateTrackMap( {
					id: 'legacy-map',
					name: 'Legacy map',
					layout: this.runtime.trackLayout,
					cells: decoded,
					checkpoints: [],
				} );
				if ( ! validation.valid || ! validation.map ) {
					throw new TrackMapLoadError( 'legacy-map', validation.errors );
				}
				customCells = validation.map.cells;
				checkpoints = validation.map.checkpoints;
				this.trackLayout = validation.map.layout;
			} catch ( err ) {
				if ( err instanceof TrackMapLoadError ) throw err;
				throw new TrackMapLoadError( 'legacy-map', [ {
					code: 'INVALID_MAP_PARAMETER',
					message: err instanceof Error ? err.message : 'The map parameter is invalid.',
				} ] );
			}
		} else {
			const result = await loadTrackMapResult( 'default' );
			if ( ! result.ok || ! result.map ) {
				throw new TrackMapLoadError( 'default', result.validation.errors );
			}
			customCells = result.map.cells;
			checkpoints = result.map.checkpoints;
			this.trackId = result.map.id;
			this.trackLayout = result.map.layout;
		}

		this.checkpoints = checkpoints;
		// Lobby remembers the last played track for the next plain boot.
		if ( ! this.runtime.test && this.trackId && this.trackId !== '__draft__' ) {
			this.preferences.setLastTrackId( this.trackId );
		}
		const navigationCells = customCells ?? TRACK_CELLS;
		try {
			this.trackNavigation = buildTrackNavigation( {
				id: this.trackId,
				layout: this.trackLayout,
				cells: navigationCells,
				checkpoints,
			} );
			this.botNavigationError = null;
		} catch ( error ) {
			this.trackNavigation = null;
			this.botNavigationError = error instanceof TrackNavigationError
				? error
				: new TrackNavigationError( error instanceof Error ? error.message : String( error ) );
		}

		if ( this.trackNavigation && ! this.trackNavigation.closed ) {
			const start = this.trackNavigation.sampleAtS( 0 );
			spawn = {
				position: [ start.position.x, 0.5, start.position.z ],
				angle: Math.atan2( start.tangent.x, start.tangent.z ),
			};
		} else if ( customCells ) {
			spawn = computeSpawnPosition( customCells );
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

		this._trackCustomCells = customCells;
		this._forestTreesId = this.preferences.getForestTrees();
		this._rebuildTrack();

		const probeHeight = 6;
		const probeStep = this.quality.lightProbeStep;
		const probes = new LightProbeGrid(
			hw * 2, probeHeight, hd * 2,
			Math.max( 4, Math.round( hw / probeStep ) ),
			2,
			Math.max( 4, Math.round( hd / probeStep ) ),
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

		const preferredId = this.preferences.getPlayerVehicle();
		this._playerVehicleId = this.models[ preferredId ] ? preferredId : 'vehicle-truck-yellow';
		this.controls = new Controls( { skipTouchUI: ! this.runtime.touchUi } );
		this.vehicleRegistry = new VehicleRegistry();
		this.vehicleFactory = new VehicleFactory( {
			world: this.world,
			scene: this.scene,
			models: this.models,
		} );
		const playerDriver = new PlayerDriver( this.controls );
		this.playerEntity = this.vehicleFactory.create( {
			id: PLAYER_VEHICLE_ID,
			modelId: this._playerVehicleId,
			driver: playerDriver,
			spawn: this._spawnState,
			isBot: false,
		} );
		this.vehicleRegistry.register( this.playerEntity );
		this.vehicle = this.playerEntity.vehicle;
		this.sphereBody = this.playerEntity.body;
		const vehicleGroup = this.vehicle.container;
		this.dirLight.target = vehicleGroup;

		this.camera = new Camera();
		this.scene.add( this.camera.debug );
		this._syncForestLodParams();
		this._forestLod?.update( this.camera.camera );

		const initialSettings = this.preferences.getHudSettings();
		this._resolveActiveGameMode( initialSettings, true );
		this._activeBotConfig = this._resolveBotConfig( initialSettings, true );
		if ( this.trackNavigation ) {
			this.botManager = new BotManager( {
				registry: this.vehicleRegistry,
				factory: this.vehicleFactory,
				track: this.trackNavigation,
				playerSpawn: this._spawnState,
				raceId: this.trackId,
				fixedDeltaSeconds: this.runtime.fixedStep,
				config: this._activeBotConfig,
			} );
			if ( this.campaignContext ) {
				this.vehicleRegistry.recreateBodiesAtSpawns();
				this.sphereBody = this.playerEntity?.body ?? null;
			}
			if ( this._activeBotConfig.debug ) {
				this.botDebugRenderer = new BotDebugRenderer( {
					scene: this.scene,
					track: this.trackNavigation,
					manager: this.botManager,
				} );
			}
		}

		this.particles = new SmokeTrails( this.scene, {
			rng: this.runtime.test ? this.rng : null,
			poolSize: this.quality.particlePoolSize,
		} );
		this.driftMarks = new DriftMarks( this.scene, this.trackId, {
			storagePrefix: storageKey( this.runtime, 'driftMarks.' ),
			maxDriftSegments: this.quality.maxDriftSegments,
			// A reload must start from the same visual state in the official
			// determinism harness. Normal play still persists cosmetic trails.
			persistent: ! this.runtime.test,
		} );
		this._syncDriftMarkVehicles();

		if ( this.runtime.enableAudio ) {
			this.audio = new GameAudio();
			this.audio.init( this.camera.camera, vehicleGroup );
			this.audio.applyMix( {
				muted: this.preferences.getAudioMuted(),
				masterVolume: this.preferences.getMasterVolume(),
				sfxVolume: this.preferences.getSfxVolume(),
				engineVolume: this.preferences.getEngineVolume(),
			} );
			this._syncVehicleAudioVoices();
		}

		this.lapTimer = new LapTimer( customCells, this.trackId, {
			storagePrefix: storageKey( this.runtime, 'bestLap.' ),
			checkpoints: this.checkpoints,
			splitsStoragePrefix: storageKey( this.runtime, 'splits.' ),
			getGhostSplits: () => this.ghostPlayer?.getSplits?.() ?? null,
			shouldShowSplitToasts: () => this.preferences?.getSplitToastsEnabled() ?? true,
			isSplitToastsDocked: () => this.preferences?.getSplitToastsDocked() ?? false,
			layout: this.trackLayout,
		} );

		if ( this.lapTimer.enabled ) {
			const ghostModelId = this.models[ 'vehicle-truck-purple' ]
				? 'vehicle-truck-purple'
				: this.models[ 'vehicle-truck-red' ]
					? 'vehicle-truck-red'
					: 'vehicle-truck-yellow';
			const ghostModel = this.models[ ghostModelId ];
			if ( ghostModel ) {
				const ghostCar = new GhostCar( this.scene, ghostModel, ghostModelId );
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
		this.settingsMenu = new SettingsMenu( {
			preferences: this.preferences,
			showPerfDetailsOption: this.runtime.enableDebugApi,
		} );
		this._mountLapResetButton();
		this._practiceCountdown = new PracticeResetCountdown();
		this._initRaceUi();
		this.lobby = new Lobby( {
			preferences: this.preferences,
			currentTrackId: this.trackId || 'default',
			storageNamespace: this.runtime.storageNamespace,
			callbacks: {
				onStartRace: () => this._startFromLobby( GAME_MODES.RACE ),
				onStartSolo: () => this._startFromLobby( GAME_MODES.SOLO ),
				onQuickRace: () => this._startQuickRace(),
				onUseTrack: ( trackId ) => this._useTrackFromLobby( trackId ),
				onRandomTrack: () => this._useTrackFromLobby( this._randomLobbyTrackId() ),
				onGameModeChange: ( change ) => {
					// Persist like Settings did, then apply the normalized values.
					if ( change.mode !== undefined ) change.mode = this.preferences.setGameMode( change.mode );
					if ( change.raceLaps !== undefined ) change.raceLaps = this.preferences.setRaceLaps( change.raceLaps );
					this._applyGameModeSettings( this.preferences.getHudSettings(), change );
				},
				onBotSettingsChange: ( change ) => {
					if ( change.opponents !== undefined ) change.opponents = this.preferences.setBotOpponents( change.opponents );
					if ( change.difficulty !== undefined ) change.difficulty = this.preferences.setBotDifficulty( change.difficulty );
					this._applyBotSettings( this.preferences.getHudSettings(), change );
				},
				onVehicleChange: ( vehicleId ) => {
					this.preferences.setPlayerVehicle( vehicleId );
				},
				onResetSoloRecord: () => {
					this.resetBestLap();
					this._syncLobbyState();
				},
				onResume: () => this.closeLobby(),
				onOpenSettings: () => this.settingsMenu?.open(),
				onToggleMute: () => {
					this.preferences.setAudioMuted( ! this.preferences.getAudioMuted() );
				},
				onToggleFullscreen: () => {
					this.fullscreenToggle?.toggle().catch( () => { /* gesture/policy */ } );
				},
				getTrackStats: ( trackId ) => this._getLobbyTrackStats( trackId ),
				getCampaignSlots: () => this.campaignStore?.getSlots() ?? [],
				getCampaignArchive: () => this.campaignManager?.getArchive() ?? [],
				createCampaign: ( slotId, difficulty ) => this.campaignManager?.createCampaign( slotId, difficulty ),
				deleteCampaign: ( slotId ) => this.campaignManager?.deleteCampaign( slotId ),
				retryCampaignArchive: ( slotId ) => this.campaignManager?.retryArchive( slotId ),
				startCampaignRound: ( slotId ) => this.campaignManager?.startCurrentRound( slotId ),
				launchCampaignRound: ( context ) => {
					if ( context ) window.location.assign( buildCampaignRoundHref( context, window.location ) );
				},
				deleteCampaignArchiveEntry: ( campaignId ) => this.campaignManager?.deleteArchiveEntry( campaignId ),
			},
		} );
		this._syncLobbyState();
		this.muteToggle = new MuteToggle( {
			preferences: this.preferences,
			enabled: this.runtime.enableAudio,
		} );
		this.pauseMenu = new PauseMenu( {
			onPause: () => {
				if ( ! this.paused ) this.pause();
			},
			onResume: () => {
				if ( this.paused && ! this.isLobbyOpen() ) this.resume();
			},
			onRestart: () => {
				this.pauseMenu?.dismiss();
				if ( this.paused ) this.resume();
				this.restartRaceSession();
			},
			onLobby: () => {
				this.pauseMenu?.dismiss();
				this.openLobby( { resumable: true } );
			},
		} );
		this._mountHudControls();
		this.controlHint = new ControlHint( {
			touch: typeof window.matchMedia === 'function' && window.matchMedia( '(pointer: coarse)' ).matches,
		} );
		this._onEscKeyDown = ( event ) => {
			if ( event.key !== 'Escape' ) return;
			if ( this.minimap?.isLegendOpen() ) {
				this.minimap.closeLegend();
				return;
			}
			// Settings and the lobby own their own Esc handling.
			if ( this.settingsMenu?.isOpen() || this.isLobbyOpen() ) return;
			if ( this.pauseMenu?.isOpen() ) this.pauseMenu.close();
			else this.pauseMenu?.open();
		};
		window.addEventListener( 'keydown', this._onEscKeyDown );
		this.preferences.subscribeSettings( ( settings ) => {
			this._applyGhostSetting( this._effectiveGhostEnabled( settings.ghostEnabled ) );
			this._applyPlayerVehicle( settings.playerVehicle );
			this._applyForestTrees( settings.forestTrees );
			this._applyGraphicsQuality( settings.graphicsQuality );
			this._applyBotSettings( settings );
			this._applyVehicleVfxSettings( settings );
			this._syncVehicleAudioVoices();
			this.audio?.applyMix( {
				muted: settings.audioMuted,
				masterVolume: settings.masterVolume,
				sfxVolume: settings.sfxVolume,
				engineVolume: settings.engineVolume,
			} );
		} );
		this._applyModePresentation();
		this._applyGhostSetting( this._effectiveGhostEnabled( this.preferences.getGhostEnabled() ) );
		this._applyVehicleVfxSettings( this.preferences.getHudSettings() );
		this._syncBotStatus();
		if ( shouldShowLobbyAtBoot( this.runtime ) ) {
			// Normal play lands in the lobby first; the scene stays paused behind it.
			this._lobbyAtBoot = true;
			this.openLobby( { resumable: false } );
			if ( this.runtime.campaignBootTarget === 'hub' ) {
				this.lobby?.openCampaign( { error: this.runtime.campaignError } );
			}
		} else {
			this._beginRaceStartSequence();
		}

		this.contactListener = {
			onContactAdded: ( bodyA, bodyB ) => {
				const entityA = this.vehicleRegistry?.getByBody( bodyA );
				const entityB = this.vehicleRegistry?.getByBody( bodyB );
				// Bot contact telemetry is vehicle-to-vehicle only. Counting each
				// road tile seam as a collision made recovery and diagnostics noisy.
				if ( entityA && entityB && entityA !== entityB ) {
					const tick = this.clock?.getFrame?.() ?? 0;
					const velA = entityA.vehicle.sphereVel;
					const velB = entityB.vehicle.sphereVel;
					const planarRelativeSpeed = Math.hypot(
						velA.x - velB.x,
						velA.z - velB.z,
					);
					entityA.noteContact( {
						tick,
						otherVehicleId: entityB.id,
						planarRelativeSpeed,
					} );
					entityB.noteContact( {
						tick,
						otherVehicleId: entityA.id,
						planarRelativeSpeed,
					} );
				}
				const playerInvolved = entityA === this.playerEntity || entityB === this.playerEntity;
				if ( playerInvolved ) this._vehicleContactCount ++;

				if ( ! this.audio ) return;
				// One impact per contact: prefer player, else a single vehicle (bot–bot
				// uses entityA). Wall hits use whichever body is a registered vehicle.
				const impactEntity = playerInvolved
					? this.playerEntity
					: ( entityA ?? entityB );
				if ( ! impactEntity ) return;
				const vehicle = impactEntity.vehicle;
				this._forward.set( 0, 0, 1 ).applyQuaternion( vehicle.container.quaternion );
				this._forward.y = 0;
				this._forward.normalize();
				const impactVelocity = Math.abs( vehicle.modelVelocity.dot( this._forward ) );
				this.audio.playImpact( impactVelocity, {
					volumeScale: impactEntity.isBot ? this._botAudioVolumeScale() : 1,
					target: vehicle.container,
					isBot: impactEntity.isBot,
				} );
			},
		};

		this.ready = true;

		if ( this.runtime.enableDebugApi ) {
			this._debugBridge = new DebugBridge( this );
			window.__GAME_DEBUG__ = this._debugBridge;
			this.perfOverlay = new PerfOverlay( { preferences: this.preferences } );
		}

		window.__GAME_READY__ = true;
	}

	_mountLapResetButton() {
		document.getElementById( 'lap-reset' )?.remove();
		const btn = document.createElement( 'button' );
		btn.type = 'button';
		btn.id = 'lap-reset';
		btn.className = 'lap-reset';
		btn.setAttribute( 'aria-label', 'Practice reset' );
		btn.setAttribute( 'title', 'Practice reset (R)' );
		btn.setAttribute( 'data-testid', 'lap-reset' );
		btn.innerHTML =
			'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">' +
			'<path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/>' +
			'</svg>';
		btn.addEventListener( 'click', () => {
			if ( this.settingsMenu?.isOpen() ) return;
			this.resetLapPractice();
		} );
		document.body.appendChild( btn );
		this._lapResetBtn = btn;
	}

	/** Clear the current track's Solo PB, splits, time medals, and stored ghost. */
	resetBestLap() {
		this._practiceResetPending = null;
		this._clearPracticeCountdownHold();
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
		const on = Boolean( enabled );
		if ( this._ghostSettingEnabled === on ) return;
		this._ghostSettingEnabled = on;
		if ( ! on ) {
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

	/**
	 * URL values establish the launch configuration. In deterministic test mode
	 * they remain authoritative for the whole session; normal play may change
	 * opponents live from Settings after launch.
	 * @param {ReturnType<import('../settings/PlayerPreferences.js').PlayerPreferences['getHudSettings']>} settings
	 * @param {boolean} [initial]
	 */
	_resolveBotConfig( settings, initial = false ) {
		if ( this.campaignContext ) return createBotConfig( this.runtime.botConfig );
		const useUrlOpponents = this.runtime.opponentsExplicit && ( initial || this.runtime.test );
		const useUrlDifficulty = this.runtime.botDifficultyExplicit && ( initial || this.runtime.test );
		const rawOpponents = useUrlOpponents ? this.runtime.opponents : settings.botOpponents;
		const opponents = resolveOpponentsForMode( this._activeGameMode, rawOpponents );
		return createBotConfig( {
			opponents,
			difficulty: useUrlDifficulty ? this.runtime.botDifficulty : settings.botDifficulty,
			seed: this.botSeed,
			debug: this.runtime.botDebug,
			experiment: this.runtime.botExperiment,
			testMode: this.runtime.test || this.runtime.experimentPreview,
		} );
	}

	/**
	 * @param {ReturnType<import('../settings/PlayerPreferences.js').PlayerPreferences['getHudSettings']>} settings
	 * @param {boolean} [initial]
	 */
	_resolveActiveGameMode( settings, initial = false ) {
		if ( this.campaignContext ) {
			this._activeGameMode = GAME_MODES.RACE;
			this._activeRaceLaps = this.campaignContext.laps;
			return;
		}
		const useUrlMode = this.runtime.gameModeExplicit && ( initial || this.runtime.test );
		const useUrlLaps = this.runtime.raceLapsExplicit && ( initial || this.runtime.test );
		this._activeGameMode = normalizeGameMode(
			useUrlMode ? this.runtime.gameMode : settings.gameMode,
		);
		this._activeRaceLaps = normalizeRaceLaps(
			useUrlLaps ? this.runtime.raceLaps : settings.raceLaps,
		);
		if (
			this._activeGameMode === GAME_MODES.RACE
			&& ! this.runtime.opponentsExplicit
			&& settings.botOpponents < 1
			&& this.preferences
		) {
			this.preferences.setBotOpponents( DEFAULT_RACE_OPPONENTS );
		}
	}

	/**
	 * @param {ReturnType<import('../settings/PlayerPreferences.js').PlayerPreferences['getHudSettings']>} settings
	 * @param {{ mode?: string, raceLaps?: number }} [userChange]
	 */
	_applyGameModeSettings( settings, userChange = {} ) {
		const lockUrl = Boolean( this.campaignContext ) || ( this.runtime.test && this.runtime.gameModeExplicit );
		const lockLaps = Boolean( this.campaignContext ) || ( this.runtime.test && this.runtime.raceLapsExplicit );
		const nextMode = lockUrl
			? this._activeGameMode
			: normalizeGameMode( userChange.mode ?? settings.gameMode );
		const nextLaps = lockLaps
			? this._activeRaceLaps
			: normalizeRaceLaps( userChange.raceLaps ?? settings.raceLaps );
		const modeChanged = nextMode !== this._activeGameMode;
		const lapsChanged = nextLaps !== this._activeRaceLaps;
		this._activeGameMode = nextMode;
		this._activeRaceLaps = nextLaps;

		if ( nextMode === GAME_MODES.RACE && settings.botOpponents < 1 && ! this.runtime.opponentsExplicit ) {
			this.preferences?.setBotOpponents( DEFAULT_RACE_OPPONENTS );
		}

		const hud = this.preferences?.getHudSettings() ?? settings;
		this._applyBotSettings( hud, nextMode === GAME_MODES.SOLO ? { opponents: 0 } : {} );
		this._applyModePresentation();
		this._applyGhostSetting( this._effectiveGhostEnabled( hud.ghostEnabled ) );

		if ( modeChanged || ( nextMode === GAME_MODES.RACE && lapsChanged ) ) {
			this.raceSession?.setTotalLaps(
				this.trackLayout === 'point-to-point' ? 1 : this._activeRaceLaps,
			);
			this.restartRaceSession();
		} else if ( nextMode === GAME_MODES.RACE ) {
			this.raceSession?.setTotalLaps(
				this.trackLayout === 'point-to-point' ? 1 : this._activeRaceLaps,
			);
		}
		this._syncLobbyState();
	}

	_initRaceUi() {
		this.raceHud = new RaceHud();
		this._mountRaceHudStack();
		this.minimap = new Minimap( {
			trackNavigation: this.trackNavigation,
			onLegendOpen: () => {
				this._minimapPauseOwned = ! this.paused;
				if ( this._minimapPauseOwned ) this.pause();
			},
			onLegendClose: () => {
				const shouldResume = (
					this._minimapPauseOwned
					&& this.paused
					&& ! this.isLobbyOpen()
					&& ! this.pauseMenu?.isOpen()
					&& ! this.settingsMenu?.isOpen()
					&& ! this.raceResults?.isVisible()
					&& ! this._sprintFinished
				);
				this._minimapPauseOwned = false;
				if ( shouldResume ) this.resume();
			},
		} );
		this._updateMinimap( 0, true );
		this.raceNameplates = this.camera
			? new RaceNameplates( { camera: this.camera.camera } )
			: null;
		this.raceResults = new RaceResultsOverlay( {
			onRaceAgain: () => this.restartRaceSession(),
			onSolo: () => {
				this.preferences?.setGameMode( GAME_MODES.SOLO );
				this._applyGameModeSettings( this.preferences.getHudSettings(), { mode: GAME_MODES.SOLO } );
			},
			onLobby: () => this.openLobby( { resumable: true } ),
		} );
		this.sprintResults = new SprintResultsOverlay( {
			onRestart: () => this.restartRaceSession(),
			onLobby: () => this.openLobby( { resumable: true } ),
		} );
		this.campaignResults = new CampaignResultsOverlay( {
			onContinue: ( result ) => this._continueFromCampaignResult( result ),
			onRetryArchive: () => this._retryCampaignArchive(),
		} );
		this.raceSession = new RaceSession( {
			totalLaps: this.trackLayout === 'point-to-point' ? 1 : this._activeRaceLaps,
			trackLength: this.trackNavigation?.length ?? 0,
			playerId: PLAYER_VEHICLE_ID,
			closed: this.trackLayout === 'circuit',
			postPlayerFinishSeconds: this.campaignContext ? CAMPAIGN_POST_PLAYER_FINISH_SECONDS : 0,
		} );
	}

	/**
	 * Push vehicle markers to the minimap.
	 * Super Low ~15 Hz, Low ~30 Hz, otherwise ~60 Hz.
	 * Pass `force` for immediate sync (init / race start).
	 *
	 * @param {number} [dt]
	 * @param {boolean} [force]
	 */
	_updateMinimap( dt = 0, force = false ) {
		if ( ! this.minimap || ! this.vehicleRegistry ) return;
		if ( ! force ) {
			const level = this.quality?.level;
			const interval = level === 'superLow' ? 1 / 15
				: level === 'low' ? 1 / 30
					: 1 / 60;
			this._minimapUpdateAccum += Number.isFinite( dt ) ? Math.max( 0, dt ) : 0;
			if ( this._minimapUpdateAccum < interval ) return;
			this._minimapUpdateAccum = 0;
		} else {
			this._minimapUpdateAccum = 0;
		}

		const vehicles = this._minimapVehicleBuffer;
		let index = 0;
		for ( const entity of this.vehicleRegistry.values() ) {
			this._minimapForward.set( 0, 0, 1 ).applyQuaternion( entity.vehicle.container.quaternion );
			let snapshot = vehicles[ index ];
			if ( ! snapshot ) {
				snapshot = { id: 0, isBot: false, x: 0, z: 0, heading: 0 };
				vehicles[ index ] = snapshot;
			}
			snapshot.id = entity.id;
			snapshot.isBot = entity.isBot;
			snapshot.x = entity.vehicle.spherePos.x;
			snapshot.z = entity.vehicle.spherePos.z;
			snapshot.heading = Math.atan2( this._minimapForward.x, this._minimapForward.z );
			index ++;
		}
		vehicles.length = index;
		this.minimap.update( { vehicles } );
	}

	_mountRaceHudStack() {
		document.getElementById( 'race-hud-stack' )?.remove();
		const stack = document.createElement( 'div' );
		stack.id = 'race-hud-stack';
		stack.className = 'race-hud-stack';
		stack.setAttribute( 'data-testid', 'race-hud-stack' );
		if ( this.raceHud?.root ) stack.appendChild( this.raceHud.root );
		const timer = document.getElementById( 'lap-timer' );
		if ( timer ) stack.appendChild( timer );
		document.body.appendChild( stack );
		this._raceHudStack = stack;
	}

	_mountHudControls() {
		document.getElementById( 'hud-controls' )?.remove();
		const cluster = document.createElement( 'nav' );
		cluster.id = 'hud-controls';
		cluster.className = 'hud-controls ui-panel';
		cluster.setAttribute( 'aria-label', 'Game controls' );
		cluster.setAttribute( 'data-testid', 'hud-controls' );
		for ( const id of [ 'pause-toggle', 'settings-open', 'fullscreen-toggle', 'mute-toggle' ] ) {
			const button = document.getElementById( id );
			if ( button ) cluster.appendChild( button );
		}
		document.body.appendChild( cluster );
		this._hudControls = cluster;
	}

	_applyModePresentation() {
		const isRace = this._activeGameMode === GAME_MODES.RACE;
		this.lapTimer?.setHudMode( isRace ? GAME_MODES.RACE : GAME_MODES.SOLO );
		this._lapResetBtn?.classList.toggle(
			'is-race-hidden',
			isRace || this.trackLayout === 'point-to-point',
		);
		if ( isRace ) {
			this.raceHud?.show();
			this.raceNameplates?.show();
			this._syncRaceNameplates();
			this._updateRaceUi();

		} else {
			this._clearRaceStartHold();
			this.raceHud?.hide();
			this.raceNameplates?.hide();
			this.raceResults?.hide();
			this.raceSession?.reset();
		}
		if ( this.trackLayout === 'circuit' ) this.sprintResults?.hide();
		this.settingsMenu?._syncToggles?.();
	}

	/**
	 * Show the lobby overlay and hold the simulation paused behind it.
	 * @param {{ resumable?: boolean }} [options]
	 */
	openLobby( options = {} ) {
		if ( ! this.lobby ) return;
		this._minimapPauseOwned = false;
		this.minimap?.dismissLegend();
		this.raceResults?.hide();
		this.sprintResults?.hide();
		this.controlHint?.hide();
		this._syncLobbyState();
		this.lobby.open( { resumable: Boolean( options.resumable ) } );
		if ( ! this.paused ) this.pause();
	}

	/** Close the lobby and resume play. */
	closeLobby() {
		this._lobbyAtBoot = false;
		this.lobby?.close();
		if ( this.paused ) this.resume();
	}

	isLobbyOpen() {
		return Boolean( this.lobby?.isOpen() );
	}

	/**
	 * Start Solo or Race from the lobby with the persisted lobby settings.
	 * @param {import('../race/GameMode.js').GameModeId} mode
	 */
	_startFromLobby( mode ) {
		if ( ! this.preferences ) return;
		this._lobbyAtBoot = false;
		// Persist the lobby choice so a reload (e.g. after a track switch) restores it.
		this.preferences.setGameMode( mode );
		this._applyGameModeSettings( this.preferences.getHudSettings(), { mode } );
		this.lobby?.close();
		if ( this.paused ) this.resume();
		this.restartRaceSession();
		this.controlHint?.show();
	}

	/** Quick race: random parameters on a random valid track, then race. */
	_startQuickRace() {
		if ( ! this.preferences ) return;
		const pick = ( list ) => list[ Math.floor( Math.random() * list.length ) ];
		this.preferences.setGameMode( GAME_MODES.RACE );
		this.preferences.setRaceLaps( pick( [ 2, 3, 5 ] ) );
		this.preferences.setBotOpponents( pick( [ 1, 3, 5 ] ) );
		this.preferences.setBotDifficulty( pick( [ 'easy', 'medium', 'hard', 'expert' ] ) );
		const trackId = this._randomLobbyTrackId();
		if ( trackId && trackId !== this.trackId ) {
			// Params persist via preferences; the reload applies them on the new track.
			this._navigateToLobbyTrack( trackId );
			return;
		}
		this._startFromLobby( GAME_MODES.RACE );
	}

	/**
	 * @returns {string | null}
	 */
	_randomLobbyTrackId() {
		const valid = ( this.lobby?.getTracks() ?? [] ).filter( ( track ) => track.valid );
		if ( valid.length === 0 ) return null;
		return valid[ Math.floor( Math.random() * valid.length ) ].id;
	}

	/**
	 * Use Track from the picker: same track just returns to setup; a different
	 * track navigates (full reload) preserving query params, as Settings did.
	 * @param {string | null} trackId
	 */
	_useTrackFromLobby( trackId ) {
		if ( ! trackId ) return;
		if ( trackId === this.trackId ) {
			this.lobby?.showScreen( 'setup' );
			return;
		}
		this._navigateToLobbyTrack( trackId );
	}

	/**
	 * @param {string} trackId
	 */
	_navigateToLobbyTrack( trackId ) {
		this.preferences?.setLastTrackId( trackId );
		window.location.assign( buildTrackHref( trackId, window.location ) );
	}

	/**
	 * @param {string} trackId
	 * @returns {{ pbSolo: number | null, bestRacePos: number | null }}
	 */
	_getLobbyTrackStats( trackId ) {
		let pbSolo = null;
		try {
			const raw = window.localStorage.getItem( storageKey( this.runtime, 'bestLap.' ) + trackId );
			const n = raw !== null ? Number( raw ) : NaN;
			pbSolo = Number.isFinite( n ) && n > 0 ? n : null;
		} catch { /* storage unavailable */ }
		return {
			pbSolo,
			bestRacePos: this.preferences?.getTrackBestRacePosition( trackId ) ?? null,
		};
	}

	/**
	 * Freeze the visible result and persist progression exactly once at finish.
	 * @param {{ position: number, id: number, label?: string }[]} standings
	 */
	_showRaceResults( standings ) {
		const playerPosition = this.raceSession?.getPlayerPosition() ?? null;
		this.preferences?.recordRacePosition( this.trackId, playerPosition );
		let medalEarned = null;
		if ( isRaceMedalWin( {
			trackId: this.trackId,
			difficulty: this._activeBotConfig.difficulty,
			opponents: this._activeBotConfig.opponents,
			laps: this._activeRaceLaps,
			sprint: this.trackLayout === 'point-to-point',
			playerPosition,
		} ) ) {
			const medal = recordRaceWin( this.trackId, this._activeBotConfig.difficulty, {
				storageNamespace: this.runtime.storageNamespace,
			} );
			if ( medal.earned && medal.difficulty ) {
				medalEarned = `FIRST WIN ON ${ medal.difficulty.toUpperCase() }`;
			}
		}
		this.raceResults?.show( {
			standings,
			playerPosition,
			medalEarned,
		} );
		this._syncLobbyState();
		return { playerPosition, medalEarned };
	}

	_finalizeCampaignRound() {
		if ( this._campaignResultCommitted || ! this.campaignContext || ! this.campaignManager || ! this.raceSession ) return;
		const standings = this.raceSession.finalStandings ?? this.raceSession.standings;
		if ( standings.length !== CAMPAIGN_DRIVER_IDS.length ) {
			this.errors.record( new Error( 'Campaign round cannot commit without six classified drivers.' ) );
			return;
		}
		this._campaignResultCommitted = true;
		try {
			const classification = standings.map( ( row ) => ( {
				driverId: row.id,
				position: row.position,
				lap: row.lap,
				s: row.s,
				distance: row.distance,
				finishStatus: this.raceSession?.isFinishedVehicle( row.id ) ? 'finished' : 'classified',
			} ) );
			const committed = this.campaignManager.commitRoundResult( {
				slotId: this.campaignContext.slotId,
				campaignId: this.campaignContext.campaignId,
				roundIndex: this.campaignContext.roundIndex,
				trackId: this.campaignContext.trackId,
				playerVehicleId: this._playerVehicleId,
				classification,
			} );
			const scored = committed.result?.classification ?? [];
			const snapshot = {
				classification: scored.map( ( row ) => ( {
					...row,
					label: this._raceLabel( row.driverId ),
				} ) ),
				standings: committed.campaign?.standings ?? [],
				roundIndex: this.campaignContext.roundIndex,
				playerPosition: standings.find( ( row ) => row.id === PLAYER_VEHICLE_ID )?.position ?? null,
				isFinal: this.campaignContext.roundIndex === 3,
				medal: committed.archive?.medal ?? committed.campaign?.medal ?? null,
				archived: committed.archived === true,
				archiveError: committed.archiveError ?? null,
			};
			this._campaignResultSnapshot = snapshot;
			this.campaignResults?.show( snapshot );
			if ( this.trackLayout === 'point-to-point' ) this._sprintFinished = true;
		} catch ( error ) {
			this._campaignResultCommitted = false;
			this.errors.record( error );
		}
	}

	_continueFromCampaignResult( result ) {
		this.campaignResults?.hide();
		this.openLobby( { resumable: false } );
		this.lobby?.openCampaign( {
			slotId: result?.isFinal ? null : this.campaignContext?.slotId,
			archive: result?.isFinal === true,
			error: result?.archiveError ?? '',
		} );
	}

	_retryCampaignArchive() {
		if ( ! this.campaignContext || ! this.campaignManager || ! this._campaignResultSnapshot ) return;
		try {
			const retried = this.campaignManager.retryArchive( this.campaignContext.slotId );
			this._campaignResultSnapshot = {
				...this._campaignResultSnapshot,
				archived: retried.archived === true,
				archiveError: retried.archiveError ?? null,
				medal: retried.archive?.medal ?? retried.campaign?.medal ?? this._campaignResultSnapshot.medal,
			};
			this.campaignResults?.show( this._campaignResultSnapshot );
		} catch ( error ) {
			this._campaignResultSnapshot = {
				...this._campaignResultSnapshot,
				archiveError: error instanceof Error ? error.message : String( error ),
			};
			this.campaignResults?.show( this._campaignResultSnapshot );
		}
	}

	/** Push the live lobby state snapshot (mode / bots / status / track). */
	_syncLobbyState() {
		if ( ! this.lobby ) return;
		this.lobby.setState( {
			currentTrackId: this.trackId || 'default',
			activeGameMode: {
				mode: this._activeGameMode,
				raceLaps: this.trackLayout === 'point-to-point' ? 1 : this._activeRaceLaps,
				sprint: this.trackLayout === 'point-to-point',
				locked: Boolean( this.campaignContext ) || ( this.runtime.test && (
					this.runtime.gameModeExplicit || this.runtime.raceLapsExplicit
				) ),
			},
			activeBots: {
				opponents: this._activeBotConfig.opponents,
				difficulty: this._activeBotConfig.difficulty,
				locked: Boolean( this.campaignContext ) || ( this.runtime.test && (
					this.runtime.opponentsExplicit || this.runtime.botDifficultyExplicit
				) ),
			},
			botStatus: this._botStatus,
		} );
	}

	/**
	 * @param {boolean} prefEnabled
	 */
	_effectiveGhostEnabled( prefEnabled ) {
		if ( this._activeGameMode === GAME_MODES.RACE ) return false;
		return Boolean( prefEnabled );
	}

	isRaceMode() {
		return this._activeGameMode === GAME_MODES.RACE;
	}

	restartRaceSession() {
		this.raceResults?.hide();
		this.sprintResults?.hide();
		this.campaignResults?.hide();
		this._campaignResultCommitted = false;
		this._campaignResultSnapshot = null;
		this._campaignPlayerInputLocked = false;
		this._sprintFinished = false;
		this.raceSession?.reset();
		this.raceSession?.setClosed( this.trackLayout === 'circuit' );
		this.raceSession?.setTotalLaps(
			this.trackLayout === 'point-to-point' ? 1 : this._activeRaceLaps,
		);
		this.raceSession?.setTrackLength( this.trackNavigation?.length ?? 0 );
		this.raceSession?.setPostPlayerFinishSeconds(
			this.campaignContext ? CAMPAIGN_POST_PLAYER_FINISH_SECONDS : 0,
		);
		try {
			this.botManager?.configure( this._activeBotConfig );
		} catch ( error ) {
			this.errors.record( error );
		}
		this.restart();
		this._applyModePresentation();
		this._beginRaceStartSequence();
	}

	/**
	 * Start-of-race 3-2-1 (skipped in test harness so stepped sims stay immediate).
	 */
	_beginRaceStartSequence() {
		if ( ! this.isRaceMode() ) {
			this._clearRaceStartHold();
			return;
		}
		if ( this.runtime.test ) {
			this._clearRaceStartHold();
			return;
		}
		this._startRaceCountdownHold();
	}

	_startRaceCountdownHold() {
		if ( ! this._practiceCountdown ) {
			this._practiceCountdown = new PracticeResetCountdown();
		}
		this._clearPracticeCountdownHold();
		this._raceStartHold = true;
		if ( this.audio ) {
			for ( const id of this.audio.voices.keys() ) this.audio.updateVoice( id, 1, 0, 0, 0 );
		}
		this._practiceCountdown.start( {
			onDone: () => {
				this._raceStartHold = false;
			},
		} );
	}

	_clearRaceStartHold() {
		this._raceStartHold = false;
		if ( ! this._practiceCountdownHold ) {
			this._practiceCountdown?.cancel();
		}
	}

	_raceLabel( vehicleId ) {
		return labelForVehicleId(
			vehicleId,
			this.campaignContext ? campaignLabelForDriverId : null,
		);
	}

	_syncRaceNameplates() {
		if ( ! this.raceNameplates || ! this.vehicleRegistry ) return;
		const rankById = new Map(
			( this.raceSession?.finalStandings ?? this.raceSession?.standings ?? [] )
				.map( ( row ) => [ row.id, row.position ] ),
		);
		const vehicles = this.vehicleRegistry.values().map( ( entity ) => ( {
			id: entity.id,
			position: {
				x: entity.vehicle.spherePos.x,
				y: entity.vehicle.spherePos.y,
				z: entity.vehicle.spherePos.z,
			},
			label: this._raceLabel( entity.id ),
			positionRank: rankById.get( entity.id ) ?? null,
		} ) );
		this.raceNameplates.syncVehicles( vehicles );
	}

	_updateRaceUi() {
		if ( ! this.isRaceMode() || ! this.raceSession ) return;
		const progressById = this.botManager?.progressById;
		const totalLaps = this.raceSession.totalLaps;
		let despawned = false;
		for ( const entity of [ ...this.vehicleRegistry?.values() ?? [] ] ) {
			if ( ! entity.isBot ) continue;
			if ( this.raceSession.isFinishedVehicle( entity.id ) ) continue;
			const progress = progressById?.get( entity.id );
			const finished = this.trackLayout === 'point-to-point'
				? progress?.finished === true
				: ( Number( progress?.lap ) || 0 ) >= totalLaps;
			if ( ! finished ) continue;
			this.raceSession.markFinished( entity.id, progress );
			if ( this.botManager?.despawnFinishedBot( entity.id ) ) despawned = true;
		}
		if ( despawned ) {
			this._syncVehicleAudioVoices();
			this._syncDriftMarkVehicles();
		}

		const entries = [];
		for ( const entity of this.vehicleRegistry?.values() ?? [] ) {
			entries.push( {
				id: entity.id,
				progress: progressById?.get( entity.id ) ?? null,
			} );
		}
		const standings = this.raceSession.updateStandings( entries );
		const display = this.raceSession.finalStandings ?? standings;
		const labeled = display.map( ( row ) => ( {
			position: row.position,
			id: row.id,
			label: this._raceLabel( row.id ),
			isPlayer: row.id === PLAYER_VEHICLE_ID,
		} ) );
		const currentLap = Math.min(
			Math.max( 1, ( this.lapTimer?.lap ?? 1 ) ),
			this.raceSession.totalLaps,
		);
		this.raceHud?.update( {
			playerPosition: this.raceSession.getPlayerPosition(),
			fieldSize: labeled.length,
			currentLap,
			totalLaps: this.raceSession.totalLaps,
			layout: this.trackLayout,
			progress: progressById?.get( PLAYER_VEHICLE_ID )?.progress ?? 0,
			standings: labeled,
		} );

		const rankById = new Map( display.map( ( row ) => [ row.id, row.position ] ) );
		const vehicles = [];
		for ( const entity of this.vehicleRegistry?.values() ?? [] ) {
			vehicles.push( {
				id: entity.id,
				position: {
					x: entity.vehicle.spherePos.x,
					y: entity.vehicle.spherePos.y,
					z: entity.vehicle.spherePos.z,
				},
				label: this._raceLabel( entity.id ),
				positionRank: rankById.get( entity.id ) ?? null,
			} );
		}
		this.raceNameplates?.syncVehicles( vehicles );
		this.raceNameplates?.update( vehicles );
	}

	/**
	 * @param {ReturnType<import('../settings/PlayerPreferences.js').PlayerPreferences['getHudSettings']>} settings
	 * @param {{opponents?:number,difficulty?:string}} [userChange]
	 */
	_applyBotSettings( settings, userChange = {} ) {
		if ( this.campaignContext ) {
			this._activeBotConfig = createBotConfig( this.runtime.botConfig );
			try {
				this.botManager?.configure( this._activeBotConfig );
			} catch ( error ) {
				this.errors.record( error );
			}
			this._syncVehicleAudioVoices();
			this._syncDriftMarkVehicles();
			this._syncBotStatus();
			if ( this.isRaceMode() ) this._syncRaceNameplates();
			this._syncLobbyState();
			return;
		}
		const lockUrl = this.runtime.test;
		let opponents = ! lockUrl && userChange.opponents !== undefined
			? userChange.opponents
			: this.runtime.opponentsExplicit
				? this._activeBotConfig.opponents
				: settings.botOpponents;
		opponents = resolveOpponentsForMode( this._activeGameMode, opponents );
		const difficulty = ! lockUrl && userChange.difficulty !== undefined
			? userChange.difficulty
			: this.runtime.botDifficultyExplicit
				? this._activeBotConfig.difficulty
				: settings.botDifficulty;
		const next = createBotConfig( {
			opponents,
			difficulty,
			seed: this.botSeed,
			debug: this.runtime.botDebug,
			experiment: this.runtime.botExperiment,
			testMode: this.runtime.test || this.runtime.experimentPreview,
		} );
		this._activeBotConfig = next;
		if ( this.botManager ) {
			try {
				this.botManager.configure( next );
			} catch ( error ) {
				this.errors.record( error );
			}
		}
		this._syncVehicleAudioVoices();
		this._syncDriftMarkVehicles();
		this._syncBotStatus();
		if ( this.isRaceMode() ) this._syncRaceNameplates();
		this._syncLobbyState();
	}

	_botAudioVolumeScale() {
		return this.preferences?.getBotAudioVolume?.() ?? 0.6;
	}

	_syncVehicleAudioVoices() {
		if ( ! this.audio || ! this.vehicleRegistry ) return;
		const botScale = this._botAudioVolumeScale();
		/** @type {{ id: number, target: import('three').Object3D, volumeScale: number, isBot: boolean }[]} */
		const desired = [];
		for ( const entity of this.vehicleRegistry.values() ) {
			desired.push( {
				id: entity.id,
				target: entity.vehicle.container,
				volumeScale: entity.isBot ? botScale : 1,
				isBot: entity.isBot,
			} );
		}
		this.audio.syncVoices( desired );
	}

	_syncDriftMarkVehicles() {
		if ( ! this.driftMarks || ! this.vehicleRegistry ) return;
		this.driftMarks.syncVehicles(
			[ ...this.vehicleRegistry.values() ].map( ( entity ) => entity.id ),
		);
	}

	_syncBotStatus() {
		if ( this._activeBotConfig.opponents <= 0 ) {
			this._botStatus = { text: '' };
		} else if ( this.botNavigationError || ! this.trackNavigation || ! this.botManager ) {
			const message = this.botNavigationError?.message ?? 'Track navigation is unavailable.';
			this._botStatus = { text: `Bots unavailable: ${ message }`, error: true };
		} else {
			this._botStatus = { text: '' };
		}
		this._syncLobbyState();
	}

	/**
	 * @param {string} vehicleId
	 */
	_applyPlayerVehicle( vehicleId ) {
		if ( ! this.vehicle ) return;
		const id = this.models[ vehicleId ] ? vehicleId : 'vehicle-truck-yellow';
		if ( id === this._playerVehicleId ) return;
		const model = this.models[ id ];
		if ( ! model ) return;
		this.vehicle.setModel( model, id );
		this._playerVehicleId = id;
		if ( this.dirLight ) {
			this.dirLight.target = this.vehicle.container;
		}
	}

	/**
	 * @param {string} forestTrees
	 */
	_applyForestTrees( forestTrees ) {
		if ( ! this.scene ) return;
		const id = forestTrees === 'alt' ? 'alt' : 'classic';
		if ( id === this._forestTreesId ) return;
		this._forestTreesId = id;
		this._rebuildTrack();
		this._syncForestLodParams();
		if ( this.camera ) this._forestLod?.update( this.camera.camera );
	}

	/**
	 * @param {{ tireMarksEnabled?: boolean, smokeVfxEnabled?: boolean }} settings
	 */
	_applyVehicleVfxSettings( settings ) {
		const tireMarks = settings.tireMarksEnabled !== false;
		const smokeVfx = settings.smokeVfxEnabled !== false;
		if ( this._tireMarksEnabled && ! tireMarks ) this.driftMarks?.clear();
		if ( this._smokeVfxEnabled && ! smokeVfx ) this.particles?.clear();
		this._tireMarksEnabled = tireMarks;
		this._smokeVfxEnabled = smokeVfx;
	}

	_rebuildTrack() {
		if ( ! this.scene ) return;
		this._forestLod?.dispose();
		this._forestLod = null;
		const { forestLod } = buildTrack( this.scene, this.models, this._trackCustomCells, {
			forestTrees: this._forestTreesId ?? 'classic',
			forestLodFrac: this.quality.forestLodFrac,
			forestCullFrac: this.quality.forestCullFrac,
			forestPad: this.quality.forestPad,
			forestKeepFrac: this.quality.forestKeepFrac ?? 1,
			decoCastShadow: this.quality.decoCastShadow,
		} );
		this._forestLod = forestLod;
		this._syncForestLodParams();
	}

	_syncForestLodParams() {
		if ( ! this._forestLod ) return;
		this._forestLod.setParams( {
			forestLodFrac: this.quality.forestLodFrac,
			forestCullFrac: this.quality.forestCullFrac,
			fogFarWorld: this.scene?.fog && 'far' in this.scene.fog ? this.scene.fog.far : 55,
			cameraFarWorld: this.camera?.camera.far ?? 60,
		} );
	}

	/**
	 * Apply graphics quality from preferences (URL `?quality=` / test mode win).
	 * Live: DPR, shadows, bloom, forest LOD/pad, deco cast shadows.
	 * Optional "Lower resolution" caps DPR at 1× (separate from Low).
	 * Antialias + LightProbeGrid apply on next page load only.
	 * @param {string} [preference]
	 */
	_applyGraphicsQuality( preference ) {
		/** @type {import('../rendering/QualitySettings.js').QualityProfile} */
		let next;
		if ( this.runtime.test ) {
			next = getQualityProfile( 'test' );
		} else if ( hasExplicitRuntimeQuality( this.runtime.quality ) ) {
			next = getQualityProfile(
				/** @type {'superLow' | 'low' | 'medium' | 'high' | 'test'} */ ( this.runtime.quality ),
			);
		} else {
			const pref = preference ?? this.preferences?.getGraphicsQuality() ?? 'auto';
			next = resolveQualityProfile( { quality: pref } );
		}
		next = applyReduceResolutionCap(
			next,
			this.preferences?.getReduceResolution() ?? false,
		);

		const prev = this.quality;
		const trackLayoutChanged = Boolean(
			prev
			&& (
				prev.forestPad !== next.forestPad
				|| prev.forestKeepFrac !== next.forestKeepFrac
				|| prev.decoCastShadow !== next.decoCastShadow
			),
		);
		if (
			prev
			&& prev.level === next.level
			&& prev.maxDpr === next.maxDpr
			&& prev.shadowMapSize === next.shadowMapSize
			&& prev.bloomEnabled === next.bloomEnabled
			&& prev.forestLodFrac === next.forestLodFrac
			&& prev.forestCullFrac === next.forestCullFrac
			&& prev.shadowsEnabled === next.shadowsEnabled
			&& prev.forestPad === next.forestPad
			&& prev.forestKeepFrac === next.forestKeepFrac
			&& prev.decoCastShadow === next.decoCastShadow
		) {
			return;
		}

		this.quality = next;
		if ( this.renderer ) applyRendererQuality( this.renderer, this.quality );
		if ( this.dirLight ) applyShadowQuality( this.dirLight, this.quality );
		this._applyBloomEffects();

		if ( trackLayoutChanged && this.scene && this.models ) {
			this._rebuildTrack();
		} else {
			this._syncForestLodParams();
		}
		if ( this.camera ) this._forestLod?.update( this.camera.camera );
	}

	_applyBloomEffects() {
		if ( ! this.renderer || ! this._bloomPass ) return;
		this.renderer.setEffects( this.quality.bloomEnabled ? [ this._bloomPass ] : [] );
	}

	_isGhostEnabled() {
		return this._effectiveGhostEnabled( this.preferences?.getGhostEnabled() ?? true );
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
		this.seed = Number( seed ) | 0;
		this.botSeed = this.seed;
		this.rng.reset( this.seed );
		this.botManager?.setSeed( this.botSeed );
		this._activeBotConfig = createBotConfig( {
			...this._activeBotConfig,
			seed: this.botSeed,
			experiment: this.runtime.botExperiment,
			testMode: this.runtime.test || this.runtime.experimentPreview,
		} );
	}

	restart() {
		const wasPaused = this.paused;

		this.pause();
		this.clock.stop();
		this.clock.reset();
		this.clock.start();
		this.rng.reset( this.seed );
		this.lapTimer.reset();
		this._sprintFinished = false;
		this.sprintResults?.hide();
		this.ghostRecorder?.reset();
		this.ghostPlayer?.resetToStart();
		this.controls.clearTestInput();
		this.particles.clear();
		this.driftMarks.clear();
		this.speedometer?.reset();
		if ( this.isRaceMode() && this.botManager ) {
			try {
				this.botManager.configure( this._activeBotConfig );
			} catch ( error ) {
				this.errors.record( error );
			}
		}
		this.botManager?.restart( { resetVehicles: false } );
		this.vehicleRegistry?.recreateBodiesAtSpawns();
		this.sphereBody = this.playerEntity?.body ?? null;
		if ( this.isRaceMode() ) {
			this.raceSession?.reset();
			this.raceSession?.setClosed( this.trackLayout === 'circuit' );
			this.raceSession?.setTotalLaps(
				this.trackLayout === 'point-to-point' ? 1 : this._activeRaceLaps,
			);
			this.raceSession?.setTrackLength( this.trackNavigation?.length ?? 0 );
		this.raceSession?.setPostPlayerFinishSeconds(
			this.campaignContext ? CAMPAIGN_POST_PLAYER_FINISH_SECONDS : 0,
		);
			this.raceResults?.hide();
			this._syncVehicleAudioVoices();
			this._syncDriftMarkVehicles();
			this._syncRaceNameplates();
		}

		if ( wasPaused ) {
			this.paused = true;
			this.clock.pause();
		} else {
			this.resume();
		}
	}

	teleportToSpawn() {
		this._practiceResetPending = null;
		this._clearPracticeCountdownHold();
		this.vehicleRegistry?.recreateBodiesAtSpawns( [ PLAYER_VEHICLE_ID ] );
		this.sphereBody = this.playerEntity?.body ?? null;
	}

	/**
	 * R key: jump to PB ghost state N seconds before finish (same pose + pace). No-op without usable PB.
	 */
	resetLapPractice() {
		if ( ! this.ready || this.destroyed || ! this.vehicle || ! this.lapTimer?.enabled ) return;
		if ( this.isRaceMode() ) return;
		if ( this.settingsMenu?.isOpen() ) return;

		const active = document.activeElement;
		if ( active && ( active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' ) ) {
			return;
		}

		if ( ! this.ghostPlayer?.hasRecording?.() ) return;

		const hotTime = practiceResetTime(
			this.ghostPlayer.getDuration() ?? 0,
			this.preferences?.getPracticeResetLead() ?? PRACTICE_RESET_LEAD_SECONDS,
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

		const seed = this.ghostPlayer.getPosesUpTo( approachTime );
		this._practiceResetPending = {
			approachTime,
			pose,
			motion,
			seed,
		};
		this._applyPoseToVehicle( pose, {
			velocity: { x: 0, y: 0, z: 0 },
			yawRate: 0,
		} );
		this.lapTimer.softResetToStart();
		this.ghostRecorder?.reset();
		this.ghostPlayer?.hide();
		this.speedometer?.reset();
		clearSplitToast();

		if ( this.camera ) this.camera.initialized = false;
		if ( this.preferences?.getPracticeResetFxEnabled() !== false ) {
			playPracticeResetFx();
		}

		if ( this.preferences?.getPracticeResetCountdownEnabled() !== false ) {
			this._startPracticeCountdownHold();
		} else {
			this._clearPracticeCountdownHold();
			this._startPendingPracticeReset();
		}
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

	_startPracticeCountdownHold() {
		if ( ! this._practiceCountdown ) {
			this._practiceCountdown = new PracticeResetCountdown();
		}
		this._clearRaceStartHold();
		this._practiceCountdownHold = true;
		// Snap engine/skid toward idle immediately (pre-reset audio would otherwise linger).
		if ( this.audio ) {
			for ( const id of this.audio.voices.keys() ) this.audio.updateVoice( id, 1, 0, 0, 0 );
		}
		this._practiceCountdown.start( {
			onDone: () => {
				this._practiceCountdownHold = false;
				this._startPendingPracticeReset();
			},
		} );
	}

	_clearPracticeCountdownHold() {
		this._practiceCountdownHold = false;
		this._practiceCountdown?.cancel();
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
		if ( this.trackLayout === 'point-to-point' ) {
			this._rKeyHeld = Boolean( this.controls?.keys?.KeyR );
			return;
		}
		const down = Boolean( this.controls?.keys?.KeyR );
		if ( down && ! this._rKeyHeld ) {
			this.resetLapPractice();
		}
		this._rKeyHeld = down;
	}

	_resetSphereBody() {
		this.playerEntity?.resetToSpawn();
		this.sphereBody = this.playerEntity?.body ?? null;
	}

	destroy() {
		this.destroyed = true;
		if ( this._raf ) cancelAnimationFrame( this._raf );
		window.removeEventListener( 'resize', this._onResize );
		this._forestLod?.dispose();
		this._forestLod = null;
		this.controls?.destroy();
		this.controls = null;
		this.speedometer?.destroy();
		this.speedometer = null;
		this.perfOverlay?.destroy();
		this.perfOverlay = null;
		this.settingsMenu?.destroy();
		this.settingsMenu = null;
		this.raceHud?.destroy();
		this.raceHud = null;
		this._raceHudStack?.remove();
		this._raceHudStack = null;
		this.raceNameplates?.destroy();
		this.raceNameplates = null;
		this.raceResults?.destroy();
		this.raceResults = null;
		this.sprintResults?.destroy();
		this.sprintResults = null;
		this.campaignResults?.destroy();
		this.campaignResults = null;
		this.minimap?.destroy();
		this.minimap = null;
		this._minimapPauseOwned = false;
		this.lobby?.destroy();
		this.lobby = null;
		this.raceSession = null;
		this.muteToggle?.destroy();
		this.muteToggle = null;
		this.pauseMenu?.destroy();
		this.pauseMenu = null;
		this._hudControls?.remove();
		this._hudControls = null;
		this.controlHint?.destroy();
		this.controlHint = null;
		if ( this._onEscKeyDown ) {
			window.removeEventListener( 'keydown', this._onEscKeyDown );
			this._onEscKeyDown = null;
		}
		this._lapResetBtn?.remove();
		this._lapResetBtn = null;
		this.ghostPlayer?.dispose();
		this.ghostPlayer = null;
		this.ghostRecorder = null;
		this._ghostStorageKey = null;
		this.preferences?.destroy();
		this.preferences = null;
		this._practiceCountdown?.destroy();
		this._practiceCountdown = null;
		this._practiceCountdownHold = false;
		this._raceStartHold = false;
		this._practiceResetPending = null;
		this.botDebugRenderer?.destroy();
		this.botDebugRenderer = null;
		this.botManager?.destroy();
		this.botManager = null;
		if ( this.audio ) {
			for ( const id of [ ...this.audio.voices.keys() ] ) this.audio.removeVoice( id );
			this.audio = null;
		}
		this.vehicleRegistry?.clear();
		this.vehicleRegistry = null;
		this.vehicleFactory = null;
		this.playerEntity = null;
		this.vehicle = null;
		this.sphereBody = null;
		clearMedalToast();
		clearSplitToast();
		clearPracticeResetFx();
		clearPracticeResetCountdown();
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
				this.renderer.info.reset();
				this.renderer.render( this.scene, this.camera.camera );
				this.audio?.syncSpatialTransforms();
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
		if ( this.paused ) {
			// Keep presenting the frozen scene behind lobby / pause overlays.
			if ( this.renderer && this.scene && this.camera ) {
				this.renderer.info.reset();
				this.renderer.render( this.scene, this.camera.camera );
				this.audio?.syncSpatialTransforms();
			}
			return;
		}

		this._timer.update();
		const dt = this.clock.getNormalDelta( this._timer.getDelta() );
		this.clock.step( 1 );
		this._updateFrame( dt );
		this.renderer.info.reset();
		this.renderer.render( this.scene, this.camera.camera );
		this.audio?.syncSpatialTransforms();
		this.perfOverlay?.update( dt, this.renderer, this.scene );
	};

	_updateFrame( dt ) {
		this._pollPracticeResetKey();

		if ( this._sprintFinished ) {
			this.controls?.update();
			if ( this.vehicle && this.camera ) {
				this.dirLight.position.set(
					this.vehicle.spherePos.x + 11.4,
					15,
					this.vehicle.spherePos.z - 5.3,
				);
				this.camera.update( dt, this.vehicle.spherePos, new THREE.Vector3() );
				this._forestLod?.update( this.camera.camera );
			}
			if ( this.audio ) {
				for ( const id of this.audio.voices.keys() ) this.audio.updateVoice( id, dt, 0, 0, 0 );
			}
			return;
		}

		if ( this._practiceCountdownHold || this._raceStartHold || this._practiceCountdown?.isActive() ) {
			this.controls?.update();
			const finished = this._practiceCountdown?.tick( dt );
			if ( finished ) {
				this._practiceCountdownHold = false;
				this._raceStartHold = false;
			}

			// Hold freezes the car; force engine/skid to idle so pre-reset audio does not linger.
			if ( this.vehicle && this.camera ) {
				this.dirLight.position.set(
					this.vehicle.spherePos.x + 11.4,
					15,
					this.vehicle.spherePos.z - 5.3
				);
				const mv = this.vehicle.modelVelocity;
				this._camLead.set( 0, 0, 1 ).applyQuaternion( this.vehicle.container.quaternion ).multiplyScalar(
					Math.sqrt( mv.x * mv.x + mv.z * mv.z ),
				);
				this.camera.update( dt, this.vehicle.spherePos, this._camLead );
				this._forestLod?.update( this.camera.camera );
			}
			if ( this.audio ) {
				for ( const id of this.audio.voices.keys() ) this.audio.updateVoice( id, dt, 0, 0, 0 );
			}
			return;
		}

		const sampledInput = this.controls.update();
		const input = this._campaignPlayerInputLocked
			? { x: 0, z: 0, touchActive: false }
			: sampledInput;
		const hasInput = input.touchActive || Math.abs( input.x ) > 0.05 || Math.abs( input.z ) > 0.05;
		if ( hasInput ) this.controlHint?.notifyInput();

		this.botManager?.update(
			this.clock.getFrame(),
			this.runtime.fixedStep,
			this.isRaceMode() && this.raceSession
				? this.raceSession.getRaceState()
				: { active: true, mode: this.runtime.mode },
		);
		for ( const botId of this.botManager?.consumeResetRequests() ?? [] ) {
			const pose = this.botManager?.getResetPose( botId );
			if ( ! pose || ! this.vehicleRegistry?.recreateBodyAtPose( botId, pose ) ) continue;
			this.botManager?.acknowledgeReset( botId );
		}

		updateWorld( this.world, this.contactListener, dt );
		for ( const entity of this.vehicleRegistry?.values() ?? [] ) {
			entity.update( dt, entity === this.playerEntity ? input : undefined );
		}
		this._updateMinimap( dt );
		this.speedometer?.update( dt, this.vehicle.sphereVel );

		this.dirLight.position.set(
			this.vehicle.spherePos.x + 11.4,
			15,
			this.vehicle.spherePos.z - 5.3
		);

		const mv = this.vehicle.modelVelocity;
		this._camLead.set( 0, 0, 1 ).applyQuaternion( this.vehicle.container.quaternion ).multiplyScalar( Math.sqrt( mv.x * mv.x + mv.z * mv.z ) );
		this.camera.update( dt, this.vehicle.spherePos, this._camLead );
		this._forestLod?.update( this.camera.camera );
		if ( this._smokeVfxEnabled ) {
			const smokeVehicles = [];
			for ( const entity of this.vehicleRegistry?.values() ?? [] ) {
				smokeVehicles.push( entity.vehicle );
			}
			this.particles.update( dt, smokeVehicles );
		} else {
			this.particles.update( dt, [] );
		}
		if ( this._tireMarksEnabled ) {
			for ( const entity of this.vehicleRegistry?.values() ?? [] ) {
				this.driftMarks.update( dt, entity.vehicle, entity.id );
			}
		}

		if ( this.audio ) {
			for ( const entity of this.vehicleRegistry?.values() ?? [] ) {
				const vehicle = entity.vehicle;
				const throttle = entity === this.playerEntity
					? input.z
					: vehicle.inputZ;
				this.audio.updateVoice(
					entity.id,
					dt,
					vehicle.linearSpeed / MAX_SPEED,
					throttle,
					vehicle.driftIntensity,
				);
			}
		}

		const lapResult = this.lapTimer.update( dt, this.vehicle.spherePos, hasInput );
		const playerProgress = this.botManager?.progressById?.get( PLAYER_VEHICLE_ID ) ?? null;
		if ( this.trackLayout === 'point-to-point' ) {
			this.lapTimer.setProgress( lapResult ? 1 : ( playerProgress?.progress ?? 0 ) );
		}
		if ( lapResult && this.isRaceMode() && this.raceSession && ! this.raceSession.isPlayerFinished() ) {
			const progressById = this.botManager?.progressById;
			const entries = [];
			for ( const entity of this.vehicleRegistry?.values() ?? [] ) {
				const progress = progressById?.get( entity.id ) ?? null;
				entries.push( {
					id: entity.id,
					progress: entity.id === PLAYER_VEHICLE_ID && this.trackLayout === 'point-to-point'
						? { ...progress, s: this.trackNavigation?.length ?? 0, progress: 1, finished: true }
						: progress,
				} );
			}
			const completedLaps = this.trackLayout === 'point-to-point'
				? 1
				: Math.max( 0, ( this.lapTimer.lap ?? 1 ) - 1 );
			const playerFinishProgress = this.trackLayout === 'point-to-point'
				? { ...playerProgress, s: this.trackNavigation?.length ?? 0, hasStarted: true }
				: { ...playerProgress, lap: completedLaps, s: 0, hasStarted: true };
			if ( completedLaps >= this.raceSession.totalLaps ) {
				this.raceSession.markFinished( PLAYER_VEHICLE_ID, playerFinishProgress );
			}
			this.raceSession.updateStandings( entries );
			const justFinished = this.raceSession.onPlayerLapComplete( completedLaps );
			if ( justFinished && this.campaignContext ) {
				this._campaignPlayerInputLocked = true;
				this.controls.clearTestInput();
			} else if ( justFinished ) {
				const standings = ( this.raceSession.finalStandings ?? this.raceSession.standings ).map( ( row ) => ( {
					position: row.position,
					id: row.id,
					label: this._raceLabel( row.id ),
				} ) );
				this._showRaceResults( standings );
				if ( this.trackLayout === 'point-to-point' ) this._sprintFinished = true;
			}
		}
		if ( lapResult && ! this.isRaceMode() && this.trackLayout === 'point-to-point' ) {
			this._sprintFinished = true;
			this.sprintResults?.show( {
				time: lapResult.lapTime,
				isBest: lapResult.isBest,
				medalEarned: lapResult.medalEarned,
			} );
		}
		this._updateRaceUi();
		if (
			this.campaignContext
			&& this.raceSession?.status === 'player-finished'
			&& this.raceSession.updateFinishWindow( dt, CAMPAIGN_DRIVER_IDS )
		) {
			this._finalizeCampaignRound();
		}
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

			if ( this.lapTimer.running ) {
				if ( this.ghostPlayer?.isLapSynced() ) {
					this.ghostPlayer.syncToLapTime( this.lapTimer.currentLapTime );
				} else {
					this.ghostPlayer?.advance( dt );
				}
			} else {
				this.ghostPlayer?.resetToStart();
			}
		}
		this.botDebugRenderer?.update();
	}

	async _loadModels() {
		/** @type {import('three/addons/loaders/GLTFLoader.js').GLTFLoader} */
		const loader = new ColorMapGLTFLoader();
		const promises = this.modelNames.map( ( name ) =>
			new Promise( ( resolve, reject ) => {
				loader.load( `models/${ name }.glb`, ( gltf ) => {
					const meshes = [];
					gltf.scene.traverse( ( child ) => {
						// Kenney kart chassis nodes are named kart-*; Vehicle.js expects "body".
						if ( /^kart-/.test( child.name ) ) child.name = 'body';
						if ( child.isMesh ) {
							const mats = Array.isArray( child.material )
								? child.material
								: ( child.material ? [ child.material ] : [] );
							for ( const mat of mats ) {
								if ( mat ) mat.side = THREE.FrontSide;
							}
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
					stampModelId( this.models[ name ], name );
					resolve( undefined );
				}, undefined, ( err ) => {
					reject( new Error( `Failed to load models/${ name }.glb: ${ err?.message ?? err }` ) );
				} );
			} )
		);
		await Promise.all( promises );
	}

}
