import { BOT_BUILD_VERSION, BOT_REPLAY_VERSION } from '../config/BotConstants.js';

export class BotReplayRecorder {

	/**
	 * @param {{
	 *   trackHash: string,
	 *   seed: number,
	 *   fixedDeltaSeconds: number,
	 *   config: Record<string, unknown>,
	 *   buildVersion?: string,
	 *   vehicles?: Array<{
	 *     id:number,
	 *     isBot:boolean,
	 *     modelId:string,
	 *     spawn:{position:[number,number,number],angle:number},
	 *   }>,
	 *   maxFrames?: number,
	 * }} metadata
	 */
	constructor( metadata ) {
		this.metadata = Object.freeze( {
			version: BOT_REPLAY_VERSION,
			buildVersion: metadata.buildVersion ?? BOT_BUILD_VERSION,
			trackHash: metadata.trackHash,
			seed: metadata.seed,
			fixedDeltaSeconds: metadata.fixedDeltaSeconds,
			config: { ...metadata.config },
			vehicles: ( metadata.vehicles ?? [] )
				.slice()
				.sort( ( a, b ) => a.id - b.id )
				.map( ( vehicle ) => ( {
					id: vehicle.id,
					isBot: vehicle.isBot,
					modelId: vehicle.modelId,
					spawn: {
						position: [ ...vehicle.spawn.position ],
						angle: vehicle.spawn.angle,
					},
				} ) ),
		} );
		this.maxFrames = metadata.maxFrames ?? 7200;
		this.frames = [];
		this.previousStates = new Map();
	}

	/**
	 * @param {number} tick
	 * @param {{
	 *   playerInput?: Record<string, unknown> | null,
	 *   decisions: Array<{botId:number,input:any,tacticalState:string,recoveryState:string}>,
	 * }} value
	 */
	record( tick, value ) {
		const decisions = value.decisions
			.slice()
			.sort( ( a, b ) => a.botId - b.botId )
			.map( ( decision ) => ( {
				botId: decision.botId,
				input: {
					throttle: decision.input.throttle,
					brake: decision.input.brake,
					steer: decision.input.steer,
					handbrake: decision.input.handbrake,
					resetRequest: decision.input.resetRequest,
				},
				tacticalState: decision.tacticalState,
				recoveryState: decision.recoveryState,
			} ) );
		const transitions = [];
		for ( const decision of decisions ) {
			const previous = this.previousStates.get( decision.botId );
			if (
				previous
				&& (
					previous.tacticalState !== decision.tacticalState
					|| previous.recoveryState !== decision.recoveryState
				)
			) {
				transitions.push( {
					botId: decision.botId,
					from: { ...previous },
					to: {
						tacticalState: decision.tacticalState,
						recoveryState: decision.recoveryState,
					},
				} );
			}
			this.previousStates.set( decision.botId, {
				tacticalState: decision.tacticalState,
				recoveryState: decision.recoveryState,
			} );
		}
		this.frames.push( {
			tick,
			playerInput: value.playerInput ? { ...value.playerInput } : null,
			decisions,
			transitions,
		} );
		if ( this.frames.length > this.maxFrames ) this.frames.shift();
	}

	export() {
		return {
			metadata: {
				...this.metadata,
				config: { ...this.metadata.config },
				vehicles: this.metadata.vehicles.map( ( vehicle ) => ( {
					...vehicle,
					spawn: {
						position: [ ...vehicle.spawn.position ],
						angle: vehicle.spawn.angle,
					},
				} ) ),
			},
			frames: this.frames.map( ( frame ) => ( {
				tick: frame.tick,
				playerInput: frame.playerInput ? { ...frame.playerInput } : null,
				decisions: frame.decisions.map( ( decision ) => ( {
					...decision,
					input: { ...decision.input },
				} ) ),
				transitions: frame.transitions.map( ( transition ) => ( {
					botId: transition.botId,
					from: { ...transition.from },
					to: { ...transition.to },
				} ) ),
			} ) ),
		};
	}

	reset() {
		this.frames = [];
		this.previousStates.clear();
	}

	static validateForTrack( replay, trackHash ) {
		if ( ! replay?.metadata || replay.metadata.version !== BOT_REPLAY_VERSION ) {
			throw new Error( 'Unsupported bot replay version.' );
		}
		if ( replay.metadata.trackHash !== trackHash ) {
			throw new Error( `Replay track hash ${ replay.metadata.trackHash } does not match ${ trackHash }.` );
		}
		return true;
	}

}
