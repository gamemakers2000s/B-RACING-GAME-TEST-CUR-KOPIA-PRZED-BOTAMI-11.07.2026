import { createIdleBotInput, sanitizeBotInput } from '../ai/BotInput.js';

export class BotDriver {

	constructor() {
		/** @type {import('../ai/BotInput.js').BotInput} */
		this.input = createIdleBotInput();
		this.legacyInput = { x: 0, z: 0, touchActive: false };
	}

	/**
	 * @param {Partial<import('../ai/BotInput.js').BotInput>} input
	 */
	setInput( input ) {
		this.input = sanitizeBotInput( input, { safeFallback: true } );
		// The existing Vehicle contract mirrors keyboard W/S: negative Z first
		// brakes a forward-moving car and then becomes reverse for recovery.
		const z = this.input.brake > 0.001
			? - this.input.brake
			: this.input.throttle;
		this.legacyInput = {
			x: this.input.steer,
			z,
			touchActive: false,
		};
		return this.input;
	}

	getInput() {
		return { ...this.input };
	}

	getLegacyInput() {
		return this.legacyInput;
	}

	reset() {
		this.input = createIdleBotInput();
		this.legacyInput = { x: 0, z: 0, touchActive: false };
	}

}
