import { captureSnapshot } from './DebugState.js';

export class DebugBridge {

	/**
	 * @param {import('../app/GameApp.js').GameApp} app
	 */
	constructor( app ) {
		this.version = 1;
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
		return {
			models: Object.keys( this._app.models ),
			loaded: Object.keys( this._app.models ).length,
			expected: this._app.modelNames.length,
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

	captureSnapshot() {
		return captureSnapshot( this._app );
	}

}
