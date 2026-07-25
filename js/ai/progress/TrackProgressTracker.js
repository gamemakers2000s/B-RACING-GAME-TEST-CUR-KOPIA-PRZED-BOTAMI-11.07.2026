function wrapDelta( delta, length ) {
	let value = delta;
	if ( value > length * 0.5 ) value -= length;
	if ( value < - length * 0.5 ) value += length;
	return value;
}

export class TrackProgressTracker {

	/**
	 * @param {import('../track/TrackNavigationModel.js').TrackNavigationModel} track
	 */
	constructor( track ) {
		this.track = track;
		this.cursor = null;
		this.s = 0;
		this.progress = 0;
		this.lap = 0;
		this.finished = false;
		this.hasStarted = false;
		this.forwardDistanceSinceStart = 0;
		this.lastDeltaS = 0;
		this.lateralError = 0;
		this.headingDot = 1;
		this.wrongWayTicks = 0;
		this.lastProjection = null;
	}

	/**
	 * @param {{x:number,y?:number,z:number}} position
	 * @param {{x:number,y?:number,z:number}} forward
	 * @param {{ fullSearch?: boolean }} [options]
	 */
	update( position, forward, options = {} ) {
		const projection = this.track.project( position, this.cursor, options );
		if ( ! projection ) return this.getState();
		const previousS = this.s;
		const hadCursor = this.cursor !== null;
		this.cursor = projection.index;
		this.s = projection.s;
		this.progress = projection.progress;
		this.lateralError = projection.lateralError;
		this.headingDot = (
			forward.x * projection.point.tangent.x
			+ ( forward.y ?? 0 ) * projection.point.tangent.y
			+ forward.z * projection.point.tangent.z
		);
		this.lastProjection = projection;

		if ( ! hadCursor ) {
			this.hasStarted = projection.s < this.track.length * 0.08;
			this.forwardDistanceSinceStart = 0;
			this.lastDeltaS = 0;
			return this.getState();
		}

		if ( ! this.track.closed ) {
			const delta = projection.s - previousS;
			this.lastDeltaS = delta;
			if ( delta > 0 ) this.forwardDistanceSinceStart += delta;
			if ( this.headingDot < - 0.25 ) this.wrongWayTicks ++;
			else this.wrongWayTicks = Math.max( 0, this.wrongWayTicks - 2 );
			if ( projection.s > this.track.length * 0.04 ) this.hasStarted = true;
			const finishTolerance = Math.max( 0.75, this.track.spacing * 1.5 );
			if (
				! this.finished
				&& this.hasStarted
				&& this.forwardDistanceSinceStart > this.track.length * 0.55
				&& projection.s >= this.track.length - finishTolerance
				&& this.headingDot > 0.1
			) {
				this.finished = true;
				this.s = this.track.length;
				this.progress = 1;
			}
			return this.getState();
		}

		const delta = wrapDelta( projection.s - previousS, this.track.length );
		this.lastDeltaS = delta;
		if ( delta > 0 ) this.forwardDistanceSinceStart += delta;
		if ( this.headingDot < - 0.25 ) this.wrongWayTicks ++;
		else this.wrongWayTicks = Math.max( 0, this.wrongWayTicks - 2 );

		const crossedStart = previousS > this.track.length * 0.8
			&& projection.s < this.track.length * 0.2
			&& delta > 0
			&& this.headingDot > 0.2;
		if ( crossedStart ) {
			if ( this.hasStarted && this.forwardDistanceSinceStart > this.track.length * 0.55 ) {
				this.lap ++;
			}
			this.hasStarted = true;
			this.forwardDistanceSinceStart = 0;
		}
		return this.getState();
	}

	reset() {
		this.cursor = null;
		this.s = 0;
		this.progress = 0;
		this.lap = 0;
		this.finished = false;
		this.hasStarted = false;
		this.forwardDistanceSinceStart = 0;
		this.lastDeltaS = 0;
		this.lateralError = 0;
		this.headingDot = 1;
		this.wrongWayTicks = 0;
		this.lastProjection = null;
	}

	getState() {
		return {
			cursor: this.cursor,
			s: this.s,
			progress: this.progress,
			lap: this.lap,
			finished: this.finished,
			hasStarted: this.hasStarted,
			forwardDistanceSinceStart: this.forwardDistanceSinceStart,
			lastDeltaS: this.lastDeltaS,
			lateralError: this.lateralError,
			headingDot: this.headingDot,
			wrongWayTicks: this.wrongWayTicks,
			projection: this.lastProjection,
		};
	}

}
