export class ErrorCollector {

	constructor() {
		/** @type {Array<{ message: string, stack?: string, name?: string, time: number }>} */
		this._errors = [];
	}

	attach( target = window ) {
		this._onError = ( event ) =>
			this.record( event.error ?? event.message );

		this._onUnhandledRejection = ( event ) =>
			this.record( event.reason );

		target.addEventListener( 'error', this._onError );
		target.addEventListener( 'unhandledrejection', this._onUnhandledRejection );
	}

	detach( target = window ) {
		if ( this._onError ) {
			target.removeEventListener( 'error', this._onError );
		}
		if ( this._onUnhandledRejection ) {
			target.removeEventListener( 'unhandledrejection', this._onUnhandledRejection );
		}
	}

	record( error ) {
		const base = serializeError( error );
		this._errors.push( { ...base, time: this._errors.length } );
	}

	getErrors() {
		return this._errors.map( ( e ) => ( { ...e } ) );
	}

	clear() {
		this._errors.length = 0;
	}

}

/**
 * @param {unknown} error
 */
export function serializeError( error ) {
	if ( error instanceof Error ) {
		return {
			message: error.message,
			stack: error.stack,
			name: error.name,
		};
	}
	return {
		message: String( error ),
		name: 'Error',
	};
}
