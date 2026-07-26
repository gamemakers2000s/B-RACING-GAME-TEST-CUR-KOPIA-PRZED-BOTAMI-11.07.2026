import { BotReplayRecorder } from './BotReplayRecorder.js';

const INPUT_FIELDS = Object.freeze( [
	'throttle',
	'brake',
	'steer',
	'handbrake',
	'resetRequest',
] );

function inputsEqual( expected, actual, epsilon ) {
	if ( ! expected || ! actual ) return false;
	for ( const field of INPUT_FIELDS ) {
		const a = expected[ field ];
		const b = actual[ field ];
		if ( typeof a === 'number' || typeof b === 'number' ) {
			if ( ! Number.isFinite( a ) || ! Number.isFinite( b ) || Math.abs( a - b ) > epsilon ) {
				return false;
			}
		} else if ( Boolean( a ) !== Boolean( b ) ) {
			return false;
		}
	}
	return true;
}

/**
 * Replay reader with two deliberately separate uses:
 * - input mode returns the recorded player/bot inputs for physics playback;
 * - decision mode compares freshly generated AI decisions with the recording.
 */
export class BotReplayPlayer {

	/**
	 * @param {{
	 *   replay: any,
	 *   trackHash: string,
	 *   mode?: 'input' | 'decision',
	 *   inputEpsilon?: number,
	 * }} options
	 */
	constructor( options ) {
		BotReplayRecorder.validateForTrack( options.replay, options.trackHash );
		if ( options.mode !== undefined && options.mode !== 'input' && options.mode !== 'decision' ) {
			throw new Error( `Unsupported bot replay mode "${ options.mode }".` );
		}
		this.mode = options.mode ?? 'input';
		this.inputEpsilon = options.inputEpsilon ?? 1e-8;
		this.metadata = options.replay.metadata;
		this.frames = new Map();
		for ( const frame of options.replay.frames ?? [] ) {
			if ( ! Number.isInteger( frame.tick ) ) continue;
			this.frames.set( frame.tick, frame );
		}
	}

	/**
	 * Return cloned inputs for deterministic physics playback.
	 * @param {number} tick
	 */
	getInputFrame( tick ) {
		if ( this.mode !== 'input' ) throw new Error( 'Replay is not in input mode.' );
		const frame = this.frames.get( tick );
		if ( ! frame ) return null;
		return {
			tick: frame.tick,
			playerInput: frame.playerInput ? { ...frame.playerInput } : null,
			botInputs: frame.decisions.map( ( decision ) => ( {
				botId: decision.botId,
				input: { ...decision.input },
			} ) ),
		};
	}

	/**
	 * Compare regenerated AI output against the recorded decision frame.
	 * @param {number} tick
	 * @param {Array<{botId:number,input:any,tacticalState:string,recoveryState:string}>} decisions
	 */
	compareDecisionFrame( tick, decisions ) {
		if ( this.mode !== 'decision' ) throw new Error( 'Replay is not in decision mode.' );
		const expectedFrame = this.frames.get( tick );
		if ( ! expectedFrame ) {
			return {
				ok: false,
				tick,
				mismatches: [ { reason: 'MISSING_RECORDED_FRAME', tick } ],
			};
		}
		const actualById = new Map( decisions.map( ( decision ) => [ decision.botId, decision ] ) );
		const mismatches = [];
		for ( const expected of expectedFrame.decisions ) {
			const actual = actualById.get( expected.botId );
			if ( ! actual ) {
				mismatches.push( { botId: expected.botId, reason: 'MISSING_BOT' } );
				continue;
			}
			if ( ! inputsEqual( expected.input, actual.input, this.inputEpsilon ) ) {
				mismatches.push( {
					botId: expected.botId,
					reason: 'INPUT_MISMATCH',
					expected: { ...expected.input },
					actual: { ...actual.input },
				} );
			}
			if ( expected.tacticalState !== actual.tacticalState ) {
				mismatches.push( {
					botId: expected.botId,
					reason: 'TACTICAL_STATE_MISMATCH',
					expected: expected.tacticalState,
					actual: actual.tacticalState,
				} );
			}
			if ( expected.recoveryState !== actual.recoveryState ) {
				mismatches.push( {
					botId: expected.botId,
					reason: 'RECOVERY_STATE_MISMATCH',
					expected: expected.recoveryState,
					actual: actual.recoveryState,
				} );
			}
			actualById.delete( expected.botId );
		}
		for ( const botId of [ ...actualById.keys() ].sort( ( a, b ) => a - b ) ) {
			mismatches.push( { botId, reason: 'UNEXPECTED_BOT' } );
		}
		return { ok: mismatches.length === 0, tick, mismatches };
	}

}
