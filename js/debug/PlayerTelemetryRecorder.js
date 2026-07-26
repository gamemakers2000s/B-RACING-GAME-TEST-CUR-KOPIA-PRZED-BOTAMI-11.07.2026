export const PLAYER_TELEMETRY_VERSION = 1;

const SAMPLE_INTERVAL_SECONDS = 1 / 20;

function rounded( value, digits = 4 ) {
	if ( ! Number.isFinite( value ) ) return 0;
	const scale = 10 ** digits;
	return Math.round( value * scale ) / scale;
}

/** @param {{x?:number,y?:number,z?:number}|null|undefined} value */
function vector( value ) {
	return [ rounded( value?.x ), rounded( value?.y ), rounded( value?.z ) ];
}

function progressSnapshot( value ) {
	if ( ! value ) return null;
	return {
		s: rounded( value.s ),
		progress: rounded( value.progress, 6 ),
		lateralError: rounded( value.lateralError ),
		headingDot: rounded( value.headingDot, 6 ),
		wrongWayTicks: value.wrongWayTicks ?? 0,
	};
}

export class PlayerTelemetryRecorder {

	/**
	 * @param {Record<string, unknown>} metadata
	 */
	constructor( metadata ) {
		this.metadata = { ...metadata };
		this.elapsed = 0;
		this.sampleAccumulator = SAMPLE_INTERVAL_SECONDS;
		this.samples = [];
		this.laps = [];
		this.completed = false;
		this.finalStandings = null;
	}

	/**
	 * @param {number} dt
	 * @param {{
	 *   frame:number,
	 *   lap:number,
	 *   lapTime:number,
	 *   input:Record<string, unknown>,
	 *   appliedInput:{x:number,z:number},
	 *   player:{position:{x:number,y:number,z:number},velocity:{x:number,y:number,z:number},quaternion:{x:number,y:number,z:number,w:number},driveSpeed:number,contacts:number},
	 *   progress?:Record<string, unknown>|null,
	 *   racePosition?:number|null,
	 *   opponents?:Array<{id:number,position:{x:number,y:number,z:number},velocity:{x:number,y:number,z:number},progress?:Record<string, unknown>|null}>,
	 * }} state
	 */
	sample( dt, state ) {
		if ( this.completed ) return;
		this.elapsed += dt;
		this.sampleAccumulator += dt;
		if ( this.sampleAccumulator + 1e-9 < SAMPLE_INTERVAL_SECONDS ) return;
		this.sampleAccumulator %= SAMPLE_INTERVAL_SECONDS;

		const velocity = state.player.velocity;
		const q = state.player.quaternion;
		this.samples.push( {
			frame: state.frame,
			t: rounded( this.elapsed ),
			lap: state.lap,
			lapTime: rounded( state.lapTime ),
			racePosition: state.racePosition ?? null,
			position: vector( state.player.position ),
			velocity: vector( velocity ),
			speedMps: rounded( Math.hypot( velocity?.x ?? 0, velocity?.z ?? 0 ) ),
			driveSpeed: rounded( state.player.driveSpeed ),
			quaternion: [ rounded( q.x, 6 ), rounded( q.y, 6 ), rounded( q.z, 6 ), rounded( q.w, 6 ) ],
			input: {
				steer: rounded( Number( state.input.steer ) ),
				throttle: rounded( Number( state.input.throttle ) ),
				brake: rounded( Number( state.input.brake ) ),
				reverse: rounded( Number( state.input.reverse ) ),
				source: String( state.input.source ?? 'unknown' ),
				legacyX: rounded( state.appliedInput.x ),
				legacyZ: rounded( state.appliedInput.z ),
			},
			contacts: state.player.contacts,
			track: progressSnapshot( state.progress ),
			opponents: ( state.opponents ?? [] ).map( ( opponent ) => ( {
				id: opponent.id,
				position: vector( opponent.position ),
				velocity: vector( opponent.velocity ),
				track: progressSnapshot( opponent.progress ),
			} ) ),
		} );
	}

	noteLap( result ) {
		if ( this.completed ) return;
		this.laps.push( {
			lap: this.laps.length + 1,
			time: rounded( result.lapTime ),
			splits: Array.isArray( result.splits ) ? result.splits.map( ( value ) => rounded( value ) ) : [],
		} );
	}

	hasReachedLapCount( count ) {
		return this.laps.length >= count;
	}

	complete( standings = null ) {
		this.completed = true;
		this.finalStandings = Array.isArray( standings ) ? standings.map( ( row ) => ( { ...row } ) ) : null;
		return this.toJSON();
	}

	toJSON() {
		return {
			version: PLAYER_TELEMETRY_VERSION,
			generatedAt: new Date().toISOString(),
			metadata: { ...this.metadata },
			summary: {
				duration: rounded( this.elapsed ),
				sampleRateHz: 20,
				sampleCount: this.samples.length,
				lapCount: this.laps.length,
				bestLap: this.laps.length > 0 ? Math.min( ...this.laps.map( ( lap ) => lap.time ) ) : null,
				completed: this.completed,
			},
			laps: this.laps.map( ( lap ) => ( { ...lap, splits: [ ...lap.splits ] } ) ),
			finalStandings: this.finalStandings?.map( ( row ) => ( { ...row } ) ) ?? null,
			samples: this.samples,
		};
	}

	download( filename ) {
		if ( typeof document === 'undefined' || typeof URL === 'undefined' ) return false;
		const blob = new Blob( [ JSON.stringify( this.toJSON() ) ], { type: 'application/json' } );
		const url = URL.createObjectURL( blob );
		const link = document.createElement( 'a' );
		link.href = url;
		link.download = filename;
		link.style.display = 'none';
		document.body.appendChild( link );
		link.click();
		link.remove();
		setTimeout( () => URL.revokeObjectURL( url ), 0 );
		return true;
	}
}
