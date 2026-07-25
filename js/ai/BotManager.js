import { BotDriver } from '../drivers/BotDriver.js';
import { createBotConfig, resolveDifficultyForBot, resolveSeedForBot } from './config/BotConfig.js';
import { BOT_ID_BASE, BOT_MODEL_IDS } from './config/BotConstants.js';
import { BotWorldSnapshotBuilder } from './BotWorldSnapshotBuilder.js';
import { BotReplayRecorder } from './debug/BotReplayRecorder.js';
import { BotStateHasher } from './debug/BotStateHasher.js';
import { BotTelemetry } from './debug/BotTelemetry.js';
import { TrackProgressTracker } from './progress/TrackProgressTracker.js';
import { assignSpawnGrid, createSpawnSlots, validateSpawnGrid } from './SpawnGrid.js';
import { BotSystem } from './BotSystem.js';
import { ObstacleBypassCoordinator } from './tactics/ObstacleBypassCoordinator.js';

function vehicleForward( vehicle ) {
	const quaternion = vehicle.container.quaternion;
	const x = 2 * ( quaternion.x * quaternion.z + quaternion.w * quaternion.y );
	const y = 2 * ( quaternion.y * quaternion.z - quaternion.w * quaternion.x );
	const z = 1 - 2 * ( quaternion.x * quaternion.x + quaternion.y * quaternion.y );
	const length = Math.hypot( x, y, z );
	return length > 1e-9 ? { x: x / length, y: y / length, z: z / length } : { x: 0, y: 0, z: 1 };
}

export class BotManager {

	/**
	 * @param {{
	 *   registry: import('../vehicles/VehicleRegistry.js').VehicleRegistry,
	 *   factory: import('../vehicles/VehicleFactory.js').VehicleFactory,
	 *   track: import('./track/TrackNavigationModel.js').TrackNavigationModel,
	 *   playerSpawn: {position:[number,number,number],angle:number},
	 *   raceId: string,
	 *   fixedDeltaSeconds: number,
	 *   config?: {opponents?:unknown,difficulty?:unknown,seed?:unknown,debug?:unknown,difficultyByBotId?:unknown,modelByBotId?:unknown,seedByBotId?:unknown,gridOrder?:unknown},
	 * }} options
	 */
	constructor( options ) {
		this.registry = options.registry;
		this.factory = options.factory;
		this.track = options.track;
		this.playerSpawn = options.playerSpawn;
		this.raceId = options.raceId;
		this.fixedDeltaSeconds = options.fixedDeltaSeconds;
		this.config = createBotConfig( options.config );
		/** @type {Map<number, BotSystem>} */
		this.systems = new Map();
		/** @type {Map<number, TrackProgressTracker>} */
		this.trackers = new Map();
		/** @type {Map<number, ReturnType<TrackProgressTracker['getState']>>} */
		this.progressById = new Map();
		/** @type {Map<number, BotTelemetry>} */
		this.telemetry = new Map();
		this.snapshotBuilder = new BotWorldSnapshotBuilder( this.registry );
		this.lastSnapshot = null;
		this.pendingResetIds = new Set();
		this.hasher = new BotStateHasher();
		/** @type {BotReplayRecorder | null} */
		this.replay = null;
		this.selectedBotId = BOT_ID_BASE;
		this.bypassCoordinator = new ObstacleBypassCoordinator();
		this.configure( this.config );
		this.replay = this._createReplay();
	}

	_createReplay() {
		return new BotReplayRecorder( {
			trackHash: this.track.hash,
			seed: this.config.seed,
			fixedDeltaSeconds: this.fixedDeltaSeconds,
			config: this.config,
			vehicles: this.registry.values().map( ( entity ) => ( {
				id: entity.id,
				isBot: entity.isBot,
				modelId: entity.modelId,
				spawn: {
					position: /** @type {[number,number,number]} */ ( [
						entity.spawn.position[ 0 ],
						entity.spawn.position[ 1 ],
						entity.spawn.position[ 2 ],
					] ),
					angle: entity.spawn.angle,
				},
			} ) ),
		} );
	}

	/**
	 * @param {{opponents?:unknown,difficulty?:unknown,seed?:unknown,debug?:unknown,experiment?:unknown,testMode?:boolean,difficultyByBotId?:unknown,modelByBotId?:unknown,seedByBotId?:unknown,gridOrder?:unknown}} config
	 */
	configure( config ) {
		const previousConfig = this.config;
		const next = createBotConfig( {
			opponents: config.opponents ?? this.config.opponents,
			difficulty: config.difficulty ?? this.config.difficulty,
			seed: config.seed ?? this.config.seed,
			debug: config.debug ?? this.config.debug,
			experiment: config.experiment ?? this.config.experiment,
			testMode: config.testMode ?? this.config.testMode,
			difficultyByBotId: config.difficultyByBotId ?? this.config.difficultyByBotId,
			modelByBotId: config.modelByBotId ?? this.config.modelByBotId,
			seedByBotId: config.seedByBotId ?? this.config.seedByBotId,
			gridOrder: config.gridOrder ?? this.config.gridOrder,
		} );
		const seedChanged = next.seed !== this.config.seed;
		const difficultyChanged = next.difficulty !== this.config.difficulty;
		const experimentChanged = next.experiment !== this.config.experiment;
		const countChanged = next.opponents !== this.config.opponents;
		const gridChanged = JSON.stringify( next.gridOrder ) !== JSON.stringify( this.config.gridOrder );
		const modelMapChanged = JSON.stringify( next.modelByBotId ) !== JSON.stringify( this.config.modelByBotId );
		const difficultyMapChanged = JSON.stringify( next.difficultyByBotId ) !== JSON.stringify( this.config.difficultyByBotId );
		const seedMapChanged = JSON.stringify( next.seedByBotId ) !== JSON.stringify( this.config.seedByBotId );
		this.config = next;

		const currentIds = [ ...this.systems.keys() ].sort( ( a, b ) => a - b );
		for ( let index = currentIds.length - 1; index >= next.opponents; index -- ) {
			const id = currentIds[ index ];
			this.registry.remove( id );
			this.systems.delete( id );
			this.trackers.delete( id );
			this.progressById.delete( id );
			this.telemetry.delete( id );
			this.pendingResetIds.delete( id );
		}

		const gridOrder = next.gridOrder ?? [ 0, ...Array.from( { length: next.opponents }, ( _, index ) => BOT_ID_BASE + index ) ];
		const spawnGrid = assignSpawnGrid(
			createSpawnSlots( this.track, next.opponents + 1, this.playerSpawn ),
			gridOrder,
		);
		const validation = validateSpawnGrid( spawnGrid );
		if ( ! validation.valid ) throw new Error( validation.errors.join( ' ' ) );
		const playerGridSpawn = spawnGrid.find( ( spawn ) => spawn.id === 0 );
		const playerEntity = this.registry.get( 0 );
		if ( playerGridSpawn && playerEntity ) playerEntity.setSpawn( playerGridSpawn );
		for ( let index = 0; index < next.opponents; index ++ ) {
			const id = BOT_ID_BASE + index;
			const spawn = spawnGrid.find( ( candidate ) => candidate.id === id );
			if ( ! spawn ) throw new Error( `Spawn for bot ${ id } is missing.` );
			const difficulty = resolveDifficultyForBot( next, id );
			const modelId = next.modelByBotId[ String( id ) ] ?? BOT_MODEL_IDS[ index % BOT_MODEL_IDS.length ];
			const existing = this.registry.get( id );
			if ( existing ) {
				existing.setSpawn( spawn );
				const system = this.systems.get( id );
				if ( difficultyChanged || difficultyMapChanged || experimentChanged ) {
					system?.setDifficulty( difficulty, next.experiment );
				}
				if ( modelMapChanged && existing.modelId !== modelId && this.factory.models[ modelId ] ) {
					existing.vehicle.setModel( this.factory.models[ modelId ], modelId );
					existing.modelId = modelId;
				}
				if ( seedChanged || seedMapChanged ) system?.reset( resolveSeedForBot( next, id, this.raceId ) );
				continue;
			}
			const driver = new BotDriver();
			const entitySpawn = {
				position: /** @type {[number,number,number]} */ ( [
					spawn.position[ 0 ],
					spawn.position[ 1 ],
					spawn.position[ 2 ],
				] ),
				angle: spawn.angle,
			};
			const entity = this.factory.create( {
				id,
				modelId,
				driver,
				spawn: entitySpawn,
				isBot: true,
			} );
			this.registry.register( entity );
			this.systems.set( id, new BotSystem( {
				botId: id,
				seed: resolveSeedForBot( next, id, this.raceId ),
				difficulty,
				experiment: next.experiment,
				track: this.track,
			} ) );
			this.trackers.set( id, new TrackProgressTracker( this.track ) );
			this.telemetry.set( id, new BotTelemetry( id ) );
		}
		for ( const [ id, system ] of this.systems ) {
			system.setDifficulty( resolveDifficultyForBot( next, id ), next.experiment );
		}
		if (
			this.replay
			&& (
				countChanged
				|| seedChanged
				|| difficultyChanged
				|| experimentChanged
				|| gridChanged
				|| modelMapChanged
				|| difficultyMapChanged
				|| seedMapChanged
				|| next.debug !== previousConfig.debug
			)
		) {
			this.replay = this._createReplay();
		}
		return this.getBots();
	}

	/**
	 * @param {number} tick
	 * @param {number} fixedDeltaSeconds
	 * @param {Record<string, unknown>} [raceState]
	 */
	update( tick, fixedDeltaSeconds, raceState = {} ) {
		if ( this.systems.size === 0 ) return null;
		for ( const entity of this.registry.values() ) {
			let tracker = this.trackers.get( entity.id );
			if ( ! tracker ) {
				tracker = new TrackProgressTracker( this.track );
				this.trackers.set( entity.id, tracker );
			}
			const progress = tracker.update(
				entity.vehicle.spherePos,
				vehicleForward( entity.vehicle ),
				{ fullSearch: entity.outOfBounds },
			);
			this.progressById.set( entity.id, progress );
		}
		const world = this.snapshotBuilder.build( {
			tick,
			progressById: this.progressById,
			botStates: new Map( [ ...this.systems.entries() ].map( ( [ id, system ] ) => (
				[ id, system.state ]
			) ) ),
			raceState,
		} );
		this.lastSnapshot = world;
		const botIds = [ ...this.systems.keys() ].sort( ( a, b ) => a - b );
		const profileByBotId = new Map( botIds.map( ( id ) => [
			id,
			this.systems.get( id ).profile,
		] ) );
		const bypassAssignments = this.bypassCoordinator.assign( {
			vehicles: world.vehicles,
			track: this.track,
			botIds,
			profileByBotId,
		} );
		const decisions = [];
		const hashRecords = [];
		for ( const id of botIds ) {
			const system = this.systems.get( id );
			const entity = this.registry.get( id );
			const progress = this.progressById.get( id );
			if ( ! entity || ! progress || ! system ) continue;
			let input;
			try {
				input = system.update( {
					tick,
					fixedDeltaSeconds,
					world,
					progress,
					outOfBounds: entity.outOfBounds,
					raceActive: raceState.active !== false,
					bypassAssignment: bypassAssignments.get( id ) ?? null,
				} );
			} catch ( error ) {
				this.telemetry.get( id )?.noteError( error );
				input = { throttle: 0, brake: 1, steer: 0, handbrake: false, resetRequest: false };
			}
			decisions.push( { id, entity, system, input } );
		}

		// Apply only after every bot has decided from the same immutable snapshot.
		for ( const decision of decisions ) {
			decision.entity.driver.setInput( decision.input );
			if ( decision.input.resetRequest || decision.entity.outOfBounds ) {
				this.pendingResetIds.add( decision.id );
			}
			const state = decision.system.getState();
			if ( state.completedPassTargetId !== null ) {
				this.telemetry.get( decision.id )?.noteCompletedOvertake();
				this.telemetry.get( state.completedPassTargetId )?.notePassedBy();
			}
			if ( state.abortedPassTargetId !== null ) {
				this.telemetry.get( decision.id )?.noteAbortedOvertake();
			}
			const vehicle = world.vehicles.find( ( candidate ) => candidate.id === decision.id );
			if ( ! vehicle ) continue;
			const trackPoint = this.track.sampleAtS( state.trackS );
			this.telemetry.get( decision.id )?.update( {
				tick,
				state,
				input: decision.input,
				vehicle,
				vehicles: world.vehicles,
				trackWidth: Math.min( trackPoint.leftWidth, trackPoint.rightWidth ),
				entity: decision.entity,
			} );
			hashRecords.push( { state, vehicle, input: decision.input } );
		}
		this.hasher.update( tick, hashRecords );
		const playerDriver = this.registry.get( 0 )?.driver;
		const playerInput = playerDriver && 'getNormalizedInput' in playerDriver
			? playerDriver.getNormalizedInput()
			: null;
		this.replay?.record( tick, {
			playerInput,
			decisions: decisions.map( ( decision ) => {
				const state = decision.system.state;
				return {
					botId: decision.id,
					input: decision.input,
					tacticalState: state.tacticalState,
					recoveryState: state.recoveryState,
				};
			} ),
		} );
		return world;
	}

	consumeResetRequests() {
		const ids = [ ...this.pendingResetIds ].sort( ( a, b ) => a - b );
		this.pendingResetIds.clear();
		return ids;
	}

	/**
	 * The manager chooses a safe deterministic pose; GameApp/VehicleEntity owns
	 * the actual physics mutation.
	 * @param {number} botId
	 */
	getResetPose( botId ) {
		const entity = this.registry.get( botId );
		// A reset is an emergency for a body that physically fell below the
		// world. It returns to its own grid slot, never to a mid-track point.
		if ( ! entity?.isBot || ! entity.outOfBounds ) return null;
		return {
			position: /** @type {[number,number,number]} */ ( [
				entity.spawn.position[ 0 ],
				entity.spawn.position[ 1 ],
				entity.spawn.position[ 2 ],
			] ),
			angle: entity.spawn.angle,
		};
	}

	acknowledgeReset( botId ) {
		this.systems.get( botId )?.acknowledgeReset();
		this.trackers.get( botId )?.reset();
		this.telemetry.get( botId )?.noteReset();
	}

	/**
	 * @param {{ resetVehicles?: boolean }} [options]
	 */
	restart( options = {} ) {
		const gridOrder = this.config.gridOrder ?? [ 0, ...Array.from( { length: this.systems.size }, ( _, index ) => BOT_ID_BASE + index ) ];
		const grid = assignSpawnGrid( createSpawnSlots( this.track, this.systems.size + 1, this.playerSpawn ), gridOrder );
		const playerSpawn = grid.find( ( spawn ) => spawn.id === 0 );
		if ( playerSpawn ) this.registry.get( 0 )?.setSpawn( playerSpawn );
		const botIds = [];
		for ( let index = 0; index < this.systems.size; index ++ ) {
			const id = BOT_ID_BASE + index;
			botIds.push( id );
			const entity = this.registry.get( id );
			const spawn = grid.find( ( candidate ) => candidate.id === id );
			if ( entity && spawn ) {
				entity.setSpawn( spawn );
				if ( entity.driver instanceof BotDriver ) entity.driver.reset();
			}
			this.systems.get( id )?.reset( resolveSeedForBot( this.config, id, this.raceId ) );
			this.trackers.get( id )?.reset();
			this.telemetry.get( id )?.reset( entity?.contacts ?? 0 );
		}
		if ( options.resetVehicles !== false ) {
			this.registry.recreateBodiesAtSpawns( botIds );
		}
		this.trackers.get( 0 )?.reset();
		this.progressById.clear();
		this.pendingResetIds.clear();
		this.lastSnapshot = null;
		this.hasher.reset();
		this.replay = this._createReplay();
	}

	setSeed( seed ) {
		this.configure( { ...this.config, seed } );
		this.hasher.reset();
		this.replay = this._createReplay();
	}

	getBots() {
		return [ ...this.systems.keys() ].sort( ( a, b ) => a - b ).map( ( id ) => ( {
			id,
			difficulty: resolveDifficultyForBot( this.config, id ),
			seed: resolveSeedForBot( this.config, id, this.raceId ),
			modelId: this.registry.get( id )?.modelId
				?? this.config.modelByBotId[ String( id ) ]
				?? BOT_MODEL_IDS[ ( id - BOT_ID_BASE ) % BOT_MODEL_IDS.length ],
		} ) );
	}

	getBotState( id ) {
		return this.systems.get( id )?.getState() ?? null;
	}

	getBotInput( id ) {
		const driver = this.registry.get( id )?.driver;
		return driver instanceof BotDriver ? driver.getInput() : null;
	}

	getBotTelemetry( id ) {
		return this.telemetry.get( id )?.toJSON( this.fixedDeltaSeconds ) ?? null;
	}

	getHashState() {
		return {
			current: this.hasher.current,
			series: this.hasher.series.map( ( value ) => ( { ...value } ) ),
		};
	}

	getReplay() {
		return this.replay?.export() ?? null;
	}

	setSelectedBot( id ) {
		if ( ! this.systems.has( id ) ) return false;
		this.selectedBotId = id;
		return true;
	}

	/**
	 * Remove a finished bot from the world without changing config.opponents.
	 * Restart / configure restores the full roster.
	 * @param {number} botId
	 * @returns {boolean}
	 */
	despawnFinishedBot( botId ) {
		const id = Number( botId );
		if ( ! this.systems.has( id ) ) return false;
		this.registry.remove( id );
		this.systems.delete( id );
		this.trackers.delete( id );
		this.progressById.delete( id );
		this.telemetry.delete( id );
		this.pendingResetIds.delete( id );
		if ( this.selectedBotId === id ) {
			const remaining = [ ...this.systems.keys() ].sort( ( a, b ) => a - b );
			this.selectedBotId = remaining[ 0 ] ?? BOT_ID_BASE;
		}
		return true;
	}

	destroy() {
		for ( const id of [ ...this.systems.keys() ] ) this.registry.remove( id );
		this.systems.clear();
		this.trackers.clear();
		this.progressById.clear();
		this.telemetry.clear();
		this.pendingResetIds.clear();
		this.lastSnapshot = null;
		this.bypassCoordinator.reset();
	}

}
