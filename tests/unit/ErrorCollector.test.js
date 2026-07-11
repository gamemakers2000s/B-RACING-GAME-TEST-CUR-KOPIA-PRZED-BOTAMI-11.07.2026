import { describe, expect, it } from 'vitest';
import { ErrorCollector } from '../../js/debug/ErrorCollector.js';

function createEventTarget() {
	/** @type {Record<string, (event: { error?: Error, message?: string, reason?: unknown }) => void>} */
	const handlers = {};
	return {
		addEventListener( type, fn ) {
			handlers[ type ] = fn;
		},
		removeEventListener( type ) {
			delete handlers[ type ];
		},
		dispatch( type, event ) {
			handlers[ type ]?.( event );
		},
	};
}

describe( 'ErrorCollector', () => {
	it( 'records errors and clears them', () => {
		const collector = new ErrorCollector();
		collector.record( new Error( 'boom' ) );
		expect( collector.getErrors() ).toHaveLength( 1 );
		collector.clear();
		expect( collector.getErrors() ).toHaveLength( 0 );
	} );

	it( 'attach records window error events', () => {
		const target = createEventTarget();
		const collector = new ErrorCollector();
		collector.attach( /** @type {any} */ ( target ) );

		target.dispatch( 'error', { error: new Error( 'window' ) } );
		expect( collector.getErrors() ).toHaveLength( 1 );

		collector.detach( /** @type {any} */ ( target ) );
		target.dispatch( 'error', { error: new Error( 'ignored' ) } );
		expect( collector.getErrors() ).toHaveLength( 1 );
	} );

	it( 'attach records unhandledrejection events', () => {
		const target = createEventTarget();
		const collector = new ErrorCollector();
		collector.attach( /** @type {any} */ ( target ) );

		target.dispatch( 'unhandledrejection', { reason: new Error( 'rejected' ) } );

		expect( collector.getErrors()[ 0 ].message ).toBe( 'rejected' );
		collector.detach( /** @type {any} */ ( target ) );
	} );
} );
