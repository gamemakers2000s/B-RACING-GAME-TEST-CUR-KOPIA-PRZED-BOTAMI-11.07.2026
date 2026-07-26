import { GamePage } from './GamePage.js';

export class BotGamePage extends GamePage {

	/**
	 * @param {{
	 *   opponents?: number,
	 *   difficulty?: string,
	 *   botSeed?: number,
	 *   botDebug?: boolean,
	 *   track?: string,
	 *   botExperiment?: string,
	 * }} [options]
	 */
	async openBots( options = {} ) {
		const opponents = options.opponents ?? 1;
		await this.open( {
			query: {
				// The no-bot regression must exercise the real Solo contract.
				mode: opponents === 0 ? 'solo' : 'race',
				opponents: String( opponents ),
				botDifficulty: options.difficulty ?? 'medium',
				botSeed: String( options.botSeed ?? 100 ),
				botDebug: options.botDebug ? '1' : '0',
				...( options.botExperiment ? { botExperiment: options.botExperiment } : {} ),
				...( options.track ? { track: options.track } : {} ),
			},
		} );
	}

	async getBots() {
		return this.page.evaluate( () => window.__GAME_DEBUG__.getBots() );
	}

	async getBotState( botId ) {
		return this.page.evaluate(
			( id ) => window.__GAME_DEBUG__.getBotState( id ),
			botId,
		);
	}

	async getBotTelemetry( botId ) {
		return this.page.evaluate(
			( id ) => window.__GAME_DEBUG__.getBotTelemetry( id ),
			botId,
		);
	}

	async getBotHashes() {
		return this.page.evaluate( () => window.__GAME_DEBUG__.getBotStateHash() );
	}

	/**
	 * @param {number} botId
	 * @param {number} lapCount
	 * @param {{maxTicks?:number,chunk?:number}} [options]
	 */
	async stepUntilLap( botId, lapCount, options = {} ) {
		const maxTicks = options.maxTicks ?? 7200;
		const chunk = options.chunk ?? 300;
		let stepped = 0;
		while ( stepped < maxTicks ) {
			await this.step( chunk );
			stepped += chunk;
			const state = await this.getBotState( botId );
			if ( state?.lap >= lapCount ) return { reached: true, stepped, state };
		}
		return {
			reached: false,
			stepped,
			state: await this.getBotState( botId ),
		};
	}

}
