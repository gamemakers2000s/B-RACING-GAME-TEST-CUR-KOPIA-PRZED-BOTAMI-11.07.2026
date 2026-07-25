export class PlayerDriver {

	/**
	 * @param {import('../Controls.js').Controls} controls
	 */
	constructor( controls ) {
		this.controls = controls;
		this.lastInput = { x: 0, z: 0, touchActive: false };
	}

	sampleInput() {
		this.lastInput = this.controls.update();
		return this.lastInput;
	}

	getLegacyInput() {
		return this.lastInput;
	}

	getNormalizedInput() {
		return this.controls.getNormalizedInput();
	}

}
