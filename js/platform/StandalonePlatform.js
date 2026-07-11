import { PlatformAdapter } from './PlatformAdapter.js';

export class StandalonePlatform extends PlatformAdapter {

	/**
	 * @param {{ variant?: string }} [options]
	 */
	constructor( options = {} ) {
		super();
		this.variant = options.variant ?? 'standalone';
		this._saveKey = `racing.save.${ this.variant }`;
	}

	async init() {
		return;
	}

	loadingStart() {}

	loadingProgress( _value ) {}

	loadingFinished() {}

	gameplayStart() {}

	gameplayStop() {}

	async loadSave() {
		try {
			const raw = localStorage.getItem( this._saveKey );
			return raw ? JSON.parse( raw ) : null;
		} catch {
			return null;
		}
	}

	async save( data ) {
		try {
			localStorage.setItem( this._saveKey, JSON.stringify( data ) );
		} catch { /* quota */ }
	}

	async getPlayer() {
		return { id: 'local', name: 'Player' };
	}

	getSystemInfo() {
		return {
			platform: this.variant,
			isMobile: /Mobi|Android/i.test( navigator.userAgent ),
		};
	}

}
