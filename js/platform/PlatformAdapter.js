/**
 * Abstract platform contract. Gameplay must not import portal SDKs directly.
 */
export class PlatformAdapter {

	async init() {}

	loadingStart() {}

	/** @param {number} _value 0..1 */
	loadingProgress( _value ) {}

	loadingFinished() {}

	gameplayStart() {}

	gameplayStop() {}

	async showCommercialBreak() {
		return false;
	}

	async showRewardedBreak() {
		return false;
	}

	async loadSave() {
		return null;
	}

	async save( _data ) {}

	async getPlayer() {
		return null;
	}

	getSystemInfo() {
		return {
			platform: 'unknown',
			isMobile: false,
		};
	}

}
