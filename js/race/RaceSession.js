import { GAME_MODES, normalizeRaceLaps, DEFAULT_RACE_LAPS } from './GameMode.js';
import { computeStandings, positionForId, raceDistance } from './RaceStandings.js';
import { PLAYER_VEHICLE_ID } from '../ai/config/BotConstants.js';

/**
 * @typedef {{
 *   id: number,
 *   distance: number,
 *   lap: number,
 *   s: number,
 *   finishOrder: number,
 * }} FinishedVehicle
 */

/**
 * Finite race session: ends when the player completes totalLaps.
 * Individual bots may finish earlier and stay in standings after despawn.
 */
export class RaceSession {

	/**
	 * @param {{
	 *   totalLaps?: number,
	 *   trackLength?: number,
	 *   playerId?: number,
	 *   closed?: boolean,
	 * }} [options]
	 */
	constructor( options = {} ) {
		this.closed = options.closed !== false;
		this.totalLaps = this.closed
			? normalizeRaceLaps( options.totalLaps, DEFAULT_RACE_LAPS )
			: 1;
		this.trackLength = Number( options.trackLength ) || 0;
		this.playerId = options.playerId ?? PLAYER_VEHICLE_ID;
		/** @type {'racing' | 'finished'} */
		this.status = 'racing';
		/** @type {ReturnType<typeof computeStandings>} */
		this.standings = [];
		/** @type {ReturnType<typeof computeStandings> | null} */
		this.finalStandings = null;
		this.playerCompletedLaps = 0;
		/** @type {Map<number, FinishedVehicle>} */
		this.finishedById = new Map();
	}

	/**
	 * @param {number} totalLaps
	 */
	setTotalLaps( totalLaps ) {
		this.totalLaps = this.closed
			? normalizeRaceLaps( totalLaps, this.totalLaps )
			: 1;
	}

	/**
	 * @param {number} trackLength
	 */
	setTrackLength( trackLength ) {
		this.trackLength = Number( trackLength ) || 0;
	}

	setClosed( closed ) {
		this.closed = closed !== false;
		if ( ! this.closed ) this.totalLaps = 1;
	}

	isFinished() {
		return this.status === 'finished';
	}

	isActive() {
		return this.status === 'racing';
	}

	/**
	 * @param {number} vehicleId
	 */
	isFinishedVehicle( vehicleId ) {
		return this.finishedById.has( Number( vehicleId ) );
	}

	/**
	 * @returns {number[]}
	 */
	getFinishedIds() {
		return [ ...this.finishedById.keys() ];
	}

	/**
	 * Freeze a vehicle's race distance at finish (bots that despawn mid-session).
	 * @param {number} vehicleId
	 * @param {import('./RaceStandings.js').ProgressLike | null | undefined} progress
	 * @returns {boolean} true if newly marked finished
	 */
	markFinished( vehicleId, progress ) {
		const id = Number( vehicleId );
		if ( ! Number.isFinite( id ) || this.finishedById.has( id ) ) return false;
		const lap = Number( progress?.lap ) || 0;
		const s = Number( progress?.s ) || 0;
		this.finishedById.set( id, {
			id,
			distance: raceDistance( progress, this.trackLength, this.closed ),
			lap,
			s,
			finishOrder: this.finishedById.size,
		} );
		return true;
	}

	/**
	 * @returns {{ active: boolean, mode: string, totalLaps: number, status: string, closed: boolean }}
	 */
	getRaceState() {
		return {
			active: this.status === 'racing',
			mode: GAME_MODES.RACE,
			totalLaps: this.totalLaps,
			status: this.status,
			closed: this.closed,
		};
	}

	/**
	 * @param {{ id: number, progress?: import('./RaceStandings.js').ProgressLike | null }[]} entries
	 */
	updateStandings( entries ) {
		if ( this.status === 'finished' ) return this.finalStandings ?? this.standings;

		/** @type {Map<number, { id: number, progress: import('./RaceStandings.js').ProgressLike }>} */
		const byId = new Map();
		for ( const finished of this.finishedById.values() ) {
			byId.set( finished.id, {
				id: finished.id,
				progress: {
					lap: finished.lap,
					s: finished.s,
					hasStarted: true,
					finishedOrder: finished.finishOrder,
				},
			} );
		}
		for ( const entry of entries ) {
			const id = entry.id;
			if ( this.finishedById.has( id ) ) continue;
			byId.set( id, {
				id,
				progress: entry.progress ?? { lap: 0, s: 0, hasStarted: false },
			} );
		}

		this.standings = computeStandings(
			[ ...byId.values() ],
			this.trackLength,
			{ closed: this.closed },
		);
		return this.standings;
	}

	/**
	 * @param {number} completedLaps number of laps the player has finished (1 after first crossing)
	 * @returns {boolean} true if the race just finished
	 */
	onPlayerLapComplete( completedLaps ) {
		const done = Math.max( 0, Number( completedLaps ) || 0 );
		this.playerCompletedLaps = done;
		if ( this.status === 'finished' ) return false;
		if ( done >= this.totalLaps ) {
			this.finish();
			return true;
		}
		return false;
	}

	finish() {
		if ( this.status === 'finished' ) return;
		this.status = 'finished';
		this.finalStandings = this.standings.map( ( row ) => ( { ...row } ) );
	}

	/**
	 * @returns {number | null}
	 */
	getPlayerPosition() {
		const list = this.finalStandings ?? this.standings;
		return positionForId( list, this.playerId );
	}

	reset() {
		this.status = 'racing';
		this.standings = [];
		this.finalStandings = null;
		this.playerCompletedLaps = 0;
		this.finishedById.clear();
	}

}
