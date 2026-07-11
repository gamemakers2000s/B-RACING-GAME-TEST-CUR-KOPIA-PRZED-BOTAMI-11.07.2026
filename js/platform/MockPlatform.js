import { PlatformAdapter } from './PlatformAdapter.js';

export class MockPlatform extends PlatformAdapter {

	/**
	 * @param {{
	 *   saveData?: unknown,
	 *   commercialBreakResult?: boolean,
	 *   rewardedBreakResult?: boolean,
	 *   player?: { id: string, name: string },
	 * }} [options]
	 */
	constructor( options = {} ) {
		super();
		this._saveData = options.saveData ?? null;
		this.commercialBreakResult = options.commercialBreakResult ?? true;
		this.rewardedBreakResult = options.rewardedBreakResult ?? true;
		this._player = options.player ?? { id: 'mock', name: 'Mock Player' };
		this.events = [];
	}

	_log( name, detail ) {
		this.events.push( { name, detail, at: Date.now() } );
	}

	async init() {
		this._log( 'init' );
	}

	loadingStart() {
		this._log( 'loadingStart' );
	}

	loadingProgress( value ) {
		this._log( 'loadingProgress', value );
	}

	loadingFinished() {
		this._log( 'loadingFinished' );
	}

	gameplayStart() {
		this._log( 'gameplayStart' );
	}

	gameplayStop() {
		this._log( 'gameplayStop' );
	}

	async showCommercialBreak() {
		this._log( 'showCommercialBreak' );
		return this.commercialBreakResult;
	}

	async showRewardedBreak() {
		this._log( 'showRewardedBreak' );
		return this.rewardedBreakResult;
	}

	async loadSave() {
		this._log( 'loadSave' );
		return this._saveData;
	}

	async save( data ) {
		this._log( 'save', data );
		this._saveData = data;
	}

	async getPlayer() {
		this._log( 'getPlayer' );
		return this._player;
	}

	getSystemInfo() {
		return {
			platform: 'mock',
			isMobile: false,
		};
	}

}
