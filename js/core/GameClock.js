const DEFAULT_STEP = 1 / 60;

export class GameClock {

	/**
	 * @param {{ testMode?: boolean, fixedStep?: number }} [options]
	 */
	constructor( options = {} ) {
		this.testMode = Boolean( options.testMode );
		this.fixedStep = options.fixedStep ?? DEFAULT_STEP;
		this.frame = 0;
		this.simulationTime = 0;
		this.running = false;
		this.paused = false;
	}

	start() {
		this.running = true;
		this.paused = false;
	}

	stop() {
		this.running = false;
	}

	pause() {
		this.paused = true;
	}

	resume() {
		this.paused = false;
	}

	getFrame() {
		return this.frame;
	}

	getSimulationTime() {
		return this.simulationTime;
	}

	/**
	 * Advance simulation by N fixed frames (test mode).
	 * @param {number} [frames]
	 */
	step( frames = 1 ) {
		const n = Math.max( 0, frames | 0 );
		this.frame += n;
		this.simulationTime += n * this.fixedStep;
		return n * this.fixedStep;
	}

	/**
	 * Delta time for one normal-mode frame from THREE.Timer.
	 * @param {number} timerDelta
	 */
	getNormalDelta( timerDelta ) {
		return Math.min( timerDelta, 1 / 30 );
	}

	reset() {
		this.frame = 0;
		this.simulationTime = 0;
		this.running = false;
		this.paused = false;
	}

}
