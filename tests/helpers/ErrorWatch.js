import { WARNING_ALLOWLIST } from './constants.js';

function isAllowlisted( text ) {
	const msg = String( text );
	return WARNING_ALLOWLIST.some( ( re ) => re.test( msg ) );
}

export class ErrorWatch {

	constructor() {
		/** @type {string[]} */
		this.pageErrors = [];
		/** @type {string[]} */
		this.consoleErrors = [];
		/** @type {string[]} */
		this.requestFailures = [];
		/** @type {string[]} */
		this.badResponses = [];
		/** @type {string[]} */
		this.warnings = [];
	}

	/**
	 * @param {import('@playwright/test').Page} page
	 */
	attach( page ) {
		page.on( 'pageerror', ( error ) => {
			this.pageErrors.push( error.stack || error.message );
		} );

		page.on( 'console', ( msg ) => {
			const text = msg.text();
			if ( msg.type() === 'error' ) {
				if ( isAllowlisted( text ) ) {
					this.warnings.push( `console: ${ text }` );
				} else {
					this.consoleErrors.push( text );
				}
			}
		} );

		page.on( 'requestfailed', ( request ) => {
			const failure = request.failure();
			const line = `${ request.method() } ${ request.url() } ${ failure?.errorText ?? '' }`.trim();
			if ( isAllowlisted( line ) ) {
				this.warnings.push( `request: ${ line }` );
			} else {
				this.requestFailures.push( line );
			}
		} );

		page.on( 'response', ( response ) => {
			const status = response.status();
			if ( status < 400 ) return;
			const line = `${ status } ${ response.url() }`;
			if ( isAllowlisted( line ) ) {
				this.warnings.push( `response: ${ line }` );
			} else {
				this.badResponses.push( line );
			}
		} );
	}

	async collectBootError( page ) {
		const boot = await page.evaluate( () => window.__GAME_BOOT_ERROR__ ?? null );
		if ( boot ) {
			this.pageErrors.push( `boot: ${ boot.message }` );
		}
	}

	hasUnexpectedErrors() {
		return (
			this.pageErrors.length > 0 ||
			this.consoleErrors.length > 0 ||
			this.requestFailures.length > 0 ||
			this.badResponses.length > 0
		);
	}

	summary() {
		return {
			pageErrors: [ ...this.pageErrors ],
			consoleErrors: [ ...this.consoleErrors ],
			requestFailures: [ ...this.requestFailures ],
			badResponses: [ ...this.badResponses ],
			warnings: [ ...this.warnings ],
		};
	}

	formatReport() {
		return JSON.stringify( this.summary(), null, 2 );
	}

}
