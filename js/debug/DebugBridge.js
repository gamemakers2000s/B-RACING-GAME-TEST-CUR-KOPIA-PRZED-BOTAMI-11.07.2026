import { captureSnapshot } from './DebugState.js';
import { GameApp } from '../app/GameApp.js';
import { rigidBody } from 'crashcat';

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
