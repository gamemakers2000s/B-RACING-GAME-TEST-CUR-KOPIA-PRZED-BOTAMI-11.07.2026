import { captureSnapshot } from './DebugState.js';
import { GameApp } from '../app/GameApp.js';
import { rigidBody } from 'crashcat';

export class DebugBridge {

	/**
	 * @param {import('../app/GameApp.js').GameApp} app
	 */
	constructor( app ) {
		this.version = 8;
		this._app = app;
	}

	getState() {
		return captureSnapshot( this._app );
	}

	getErrors() {
		return this._app.errors.getErrors();
	}

	getRendererInfo() {
		const info = this._app.renderer.info;
		return {
			memory: { ...info.memory },
			render: { ...info.render },
			programs: info.programs?.length ?? 0,
		};
	}

	getAssetStatus() {
		const loadedModels = Object.keys( this._app.models );
		return {
			models: loadedModels,
			loaded: loadedModels.length,
			// GLB manifest + every model registered by `_registerProceduralVehicles`.
			expected: this._app.modelNames.length + this._app._proceduralModelCount,
			customMapLoaded: this._app.customMapLoaded,
			trackCellCount: this._app.trackCellCount,
		};
	}

	getPhysicsInfo() {
		const pos = this._app.vehicle?.spherePos;
		return {
			vehicleContacts: this._app._vehicleContactCount,
			crashed: pos ? pos.y < - 5 : false,
		};
	}

	getBots() {
		return this._app.botManager?.getBots() ?? [];
	}

	/**
	 * @param {number} botId
	 */
	getBotState( botId ) {
		return this._app.botManager?.getBotState( Number( botId ) ) ?? null;
	}

	/**
	 * @param {number} botId
	 */
	getBotInput( botId ) {
		return this._app.botManager?.getBotInput( Number( botId ) ) ?? null;
	}

	/**
	 * @param {number} botId
	 */
	getBotTelemetry( botId ) {
		return this._app.botManager?.getBotTelemetry( Number( botId ) ) ?? null;
	}

	getTrackNavigation() {
		return this._app.trackNavigation?.toDebugJSON() ?? null;
	}

	getSimulationTick() {
		return this._app.clock.getFrame();
	}

	getBotStateHash() {
		return this._app.botManager?.getHashState() ?? {
			current: '00000000',
			series: [],
		};
	}

	getBotReplay() {
		return this._app.botManager?.getReplay() ?? null;
	}

	getCampaignState() {
		const app = this._app;
		return {
			context: app.campaignContext ? JSON.parse( JSON.stringify( app.campaignContext ) ) : null,
			slots: app.campaignStore?.getSlots().map( ( slot ) => ( {
				slotId: slot.slotId,
				status: slot.status,
				campaignId: slot.campaign?.campaignId ?? null,
				currentRoundIndex: slot.campaign?.currentRoundIndex ?? null,
			} ) ) ?? [],
			archive: app.campaignManager?.getArchive().map( ( entry ) => ( {
				campaignId: entry.campaignId,
				medal: entry.medal,
				finalPosition: entry.finalPosition,
			} ) ) ?? [],
			raceStatus: app.raceSession?.status ?? null,
			finishWindowRemaining: app.raceSession?.finishWindowRemaining ?? 0,
			playerInputLocked: app._campaignPlayerInputLocked === true,
			resultCommitted: app._campaignResultCommitted === true,
		};
	}

	openCampaignHub() {
		this._app.openLobby?.( { resumable: true } );
		this._app.lobby?.openCampaign( { error: this._app.runtime.campaignError ?? '' } );
	}

	async createCampaignForTest( slotId = 1, difficulty = 'campaign-default', seed = 12345 ) {
		if ( ! this._app.runtime.test ) throw new Error( 'createCampaignForTest is test-mode only' );
		return this._app.campaignManager?.createCampaign( Number( slotId ), difficulty, {
			seed: Number( seed ) | 0,
			createdAt: '2026-01-01T00:00:00.000Z',
			skipTrackValidation: true,
		} ) ?? null;
	}

	getCampaignRoundContextForTest( slotId = 1 ) {
		if ( ! this._app.runtime.test ) throw new Error( 'getCampaignRoundContextForTest is test-mode only' );
		const context = this._app.campaignManager?.startCurrentRound( Number( slotId ) );
		return context ?? null;
	}

	finalizeCampaignRaceForTest() {
		if ( ! this._app.runtime.test ) throw new Error( 'finalizeCampaignRaceForTest is test-mode only' );
		const app = this._app;
		if ( ! app.campaignContext || ! app.raceSession ) return { finished: false };
		const length = app.trackNavigation?.length ?? 1;
		for ( let index = 0; index < app.campaignContext.gridOrder.length; index ++ ) {
			const id = app.campaignContext.gridOrder[ index ];
			app.raceSession.markFinished( id, {
				lap: app.raceSession.totalLaps,
				s: Math.max( 0, length - index ),
				hasStarted: true,
			} );
		}
		app.raceSession.updateStandings( [] );
		if ( ! app.raceSession.isPlayerFinished() ) app.raceSession.onPlayerLapComplete( app.raceSession.totalLaps );
		app._campaignPlayerInputLocked = true;
		app.raceSession.updateFinishWindow( 10, app.campaignContext.gridOrder );
		app._finalizeCampaignRound();
		return { finished: true, committed: app._campaignResultCommitted === true };
	}

	getRaceState() {
		const app = this._app;
		const isRace = app.isRaceMode?.() ?? false;
		return {
			mode: isRace ? 'race' : 'solo',
			raceLaps: isRace ? ( app.raceSession?.totalLaps ?? app._activeRaceLaps ?? null ) : null,
			layout: app.trackLayout ?? 'circuit',
			ghostEnabled: app._effectiveGhostEnabled?.( app.preferences?.getGhostEnabled?.() ?? true ) ?? true,
			opponents: app._activeBotConfig?.opponents ?? 0,
			status: isRace ? ( app.raceSession?.status ?? 'racing' ) : null,
		};
	}

	/**
	 * Test hook: the lobby never auto-opens in test mode, but UI specs drive it
	 * through the same open/close path as normal play.
	 */
	openLobby() {
		this._app.openLobby?.( { resumable: true } );
	}

	closeLobby() {
		this._app.closeLobby?.();
	}

	isLobbyOpen() {
		return this._app.isLobbyOpen?.() ?? false;
	}

	/**
	 * Test-only: complete the player's remaining race laps and show results.
	 */
	completeRaceLapForTest() {
		if ( ! this._app.runtime.test ) {
			throw new Error( 'completeRaceLapForTest is test-mode only' );
		}
		const app = this._app;
		if ( ! app.isRaceMode?.() || ! app.raceSession ) {
			return { finished: false };
		}
		const progressById = app.botManager?.progressById;
		const entries = [];
		for ( const entity of app.vehicleRegistry?.values() ?? [] ) {
			entries.push( {
				id: entity.id,
				progress: progressById?.get( entity.id ) ?? null,
			} );
		}
		if ( app.campaignContext ) {
			app.raceSession.markFinished( 0, {
				lap: app.raceSession.totalLaps,
				s: app.trackLayout === 'point-to-point' ? ( app.trackNavigation?.length ?? 0 ) : 0,
				hasStarted: true,
			} );
		}
		app.raceSession.updateStandings( entries );
		const finished = app.raceSession.onPlayerLapComplete( app.raceSession.totalLaps );
		if ( finished && app.campaignContext ) {
			app._campaignPlayerInputLocked = true;
			return { finished: true, status: app.raceSession.status };
		}
		if ( finished ) {
			const standings = ( app.raceSession.finalStandings ?? app.raceSession.standings ).map( ( row ) => ( {
				position: row.position,
				id: row.id,
				label: row.id === 0 ? 'YOU' : `P${ row.id }`,
			} ) );
			app._showRaceResults?.( standings );
		}
		return { finished };
	}

	/**
	 * @param {number} botId
	 */
	setSelectedBot( botId ) {
		return this._app.botManager?.setSelectedBot( Number( botId ) ) ?? false;
	}

	/**
	 * Test-only: place a bot on the track path and give it forward speed.
	 * @param {number} botId
	 * @param {number} s
	 * @param {number} [lateralOffset]
	 * @param {number} [speed]
	 */
	setBotTrackSpeedForTest( botId, s, lateralOffset = 0, speed = 0 ) {
		if ( ! this._app.runtime.test ) {
			throw new Error( 'setBotTrackSpeedForTest is test-mode only' );
		}
		const id = Number( botId );
		const entity = this._app.vehicleRegistry?.get( id );
		const track = this._app.trackNavigation;
		if ( ! entity || ! entity.isBot || ! track ) return false;
		const sample = track.sampleAtS( Number( s ), Number( lateralOffset ) );
		const forwardSpeed = Number( speed );
		entity.resetToPose( {
			position: [ sample.position.x, 0.5, sample.position.z ],
			angle: Math.atan2( sample.tangent.x, sample.tangent.z ),
			velocity: [
				sample.tangent.x * forwardSpeed,
				0,
				sample.tangent.z * forwardSpeed,
			],
		} );
		this._app.botManager?.trackers.get( id )?.reset();
		return true;
	}

	/**
	 * Test-only deterministic recovery precondition.
	 * @param {number} botId
	 * @param {number} s
	 * @param {number} [lateralOffset]
	 * @param {number} [yawOffset]
	 */
	setBotTrackPoseForTest( botId, s, lateralOffset = 0, yawOffset = 0 ) {
		if ( ! this._app.runtime.test ) {
			throw new Error( 'setBotTrackPoseForTest is test-mode only' );
		}
		const id = Number( botId );
		const entity = this._app.vehicleRegistry?.get( id );
		const track = this._app.trackNavigation;
		if ( ! entity || ! entity.isBot || ! track ) return false;
		const sample = track.sampleAtS( Number( s ), Number( lateralOffset ) );
		entity.resetToPose( {
			position: [ sample.position.x, 0.5, sample.position.z ],
			angle: Math.atan2( sample.tangent.x, sample.tangent.z ) + Number( yawOffset ),
		} );
		this._app.botManager?.trackers.get( id )?.reset();
		return true;
	}

	/**
	 * Test-only clean-lap setup used to measure bot pace without a stationary
	 * player car becoming an artificial obstacle on every lap.
	 * @param {boolean} active
	 */
	setPlayerActiveForTest( active ) {
		if ( ! this._app.runtime.test ) {
			throw new Error( 'setPlayerActiveForTest is test-mode only' );
		}
		const entity = this._app.playerEntity;
		if ( ! entity ) return false;
		if ( active ) {
			entity.isActive = true;
			entity.resetToSpawn();
		} else {
			entity.resetToPose( { position: [ 100, 0.5, 100 ], angle: 0 } );
			entity.isActive = false;
		}
		return true;
	}

	getGhostInfo() {
		const player = this._app.ghostPlayer;
		const car = player?.car;
		const root = car?.root;
		let sceneCount = 0;
		this._app.scene?.traverse( ( obj ) => {
			if ( obj.name === 'ghost-car' ) sceneCount ++;
		} );
		return {
			hasRecording: player?.hasRecording() ?? false,
			recorderActive: this._app.ghostRecorder?.isActive() ?? false,
			visible: root?.visible ?? false,
			position: root
				? { x: root.position.x, y: root.position.y, z: root.position.z }
				: null,
			name: root?.name ?? null,
			sceneCount,
			playTime: player?.getPlayTime?.() ?? 0,
			syncMode: player?.getSyncMode?.() ?? null,
		};
	}

	pause() {
		this._app.pause();
	}

	resume() {
		this._app.resume();
	}

	/**
	 * @param {number} frames
	 */
	step( frames ) {
		this._app.stepSimulation( frames );
	}

	restart() {
		this._app.restart();
	}

	resetBestLap() {
		this._app.resetBestLap();
	}

	/**
	 * @param {import('../core/InputFormat.js').NormalizedInput} input
	 */
	setInput( input ) {
		this._app.controls.setTestInput( input );
	}

	clearInput() {
		this._app.controls.clearTestInput();
	}

	/**
	 * @param {number} seed
	 */
	setSeed( seed ) {
		this._app.setSeed( seed );
	}

	teleportToSpawn() {
		this._app.teleportToSpawn();
	}

	/** Test-mode only: place vehicle below crash threshold when track geometry prevents natural falls. */
	induceFallForTest() {
		if ( ! this._app.runtime.test ) {
			throw new Error( 'induceFallForTest is test-mode only' );
		}

		const vehicle = this._app.vehicle;
		const x = vehicle.spherePos.x;
		const z = vehicle.spherePos.z;
		rigidBody.setPosition( this._app.world, this._app.sphereBody, [ x, - 6, z ], false );
		vehicle.spherePos.set( x, - 6, z );
		vehicle.sphereVel.set( 0, 0, 0 );
		vehicle.linearSpeed = 0;
		vehicle.angularSpeed = 0;
	}

	captureSnapshot() {
		return captureSnapshot( this._app );
	}

	destroyGame() {
		this._app.destroy();
	}

	async rebootGame() {
		const runtime = this._app.runtime;
		this._app.destroy();
		delete window.__GAME_DEBUG__;
		window.__GAME_READY__ = false;

		const app = new GameApp( { runtime } );
		await app.init();
		app.start();
	}

}
