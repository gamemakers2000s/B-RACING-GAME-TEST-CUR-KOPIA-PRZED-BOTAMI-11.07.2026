import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	PRACTICE_RESET_COUNTDOWN_DIGIT_SECONDS,
	PracticeResetCountdown,
	clearPracticeResetCountdown,
} from '../../js/ui/PracticeResetCountdown.js';

function installMinimalDocument() {
	/** @type {Map<string, any>} */
	const byId = new Map();

	function createElement() {
		/** @type {any} */
		const el = {
			id: '',
			className: '',
			textContent: '',
			dataset: /** @type {Record<string, string>} */ ( {} ),
			offsetWidth: 1,
			attributes: /** @type {Record<string, string>} */ ( {} ),
			children: /** @type {any[]} */ ( [] ),
			classList: {
				_set: new Set(),
				add( name ) {
					this._set.add( name );
				},
				remove( ...names ) {
					for ( const name of names ) this._set.delete( name );
				},
				contains( name ) {
					return this._set.has( name );
				},
			},
			setAttribute( key, value ) {
				this.attributes[ key ] = String( value );
				if ( key === 'id' && value ) byId.set( value, el );
			},
			querySelector( sel ) {
				if ( sel === '.practice-reset-countdown__digit' ) {
					return this.children.find( ( c ) => c.className === 'practice-reset-countdown__digit' ) ?? null;
				}
				return null;
			},
			appendChild( child ) {
				this.children.push( child );
				return child;
			},
			remove() {
				if ( el.id ) byId.delete( el.id );
			},
		};
		Object.defineProperty( el, 'id', {
			get() {
				return this.attributes.id ?? '';
			},
			set( value ) {
				this.attributes.id = String( value );
				if ( value ) byId.set( value, el );
			},
		} );
		return el;
	}

	const body = {
		appendChild( node ) {
			if ( node?.id ) byId.set( node.id, node );
			return node;
		},
	};

	Object.defineProperty( globalThis, 'document', {
		configurable: true,
		value: {
			body,
			createElement,
			getElementById( id ) {
				return byId.get( id ) ?? null;
			},
		},
	} );
}

describe( 'PracticeResetCountdown', () => {
	afterEach( () => {
		clearPracticeResetCountdown();
	} );

	it( 'shows 3 then advances to 2 and 1 then finishes', () => {
		installMinimalDocument();
		const onDone = vi.fn();
		const countdown = new PracticeResetCountdown();
		countdown.start( { onDone } );

		const root = globalThis.document.getElementById( 'practice-reset-countdown' );
		const digit = root?.querySelector( '.practice-reset-countdown__digit' );
		expect( root?.classList.contains( 'is-visible' ) ).toBe( true );
		expect( digit?.textContent ).toBe( '3' );
		expect( countdown.isActive() ).toBe( true );

		expect( countdown.tick( PRACTICE_RESET_COUNTDOWN_DIGIT_SECONDS ) ).toBe( false );
		expect( digit?.textContent ).toBe( '2' );

		expect( countdown.tick( PRACTICE_RESET_COUNTDOWN_DIGIT_SECONDS ) ).toBe( false );
		expect( digit?.textContent ).toBe( '1' );

		expect( countdown.tick( PRACTICE_RESET_COUNTDOWN_DIGIT_SECONDS ) ).toBe( true );
		expect( countdown.isActive() ).toBe( false );
		expect( onDone ).toHaveBeenCalledTimes( 1 );
		expect( root?.classList.contains( 'is-visible' ) ).toBe( false );

		countdown.destroy();
	} );

	it( 'cancel stops without calling onDone', () => {
		installMinimalDocument();
		const onDone = vi.fn();
		const countdown = new PracticeResetCountdown();
		countdown.start( { onDone } );
		countdown.cancel();
		expect( countdown.isActive() ).toBe( false );
		expect( onDone ).not.toHaveBeenCalled();
		expect( countdown.tick( 1 ) ).toBe( false );
		countdown.destroy();
	} );

	it( 'restart replaces an in-progress countdown', () => {
		installMinimalDocument();
		const firstDone = vi.fn();
		const secondDone = vi.fn();
		const countdown = new PracticeResetCountdown();
		countdown.start( { onDone: firstDone } );
		countdown.tick( PRACTICE_RESET_COUNTDOWN_DIGIT_SECONDS );
		countdown.start( { onDone: secondDone } );
		const digit = globalThis.document
			.getElementById( 'practice-reset-countdown' )
			?.querySelector( '.practice-reset-countdown__digit' );
		expect( digit?.textContent ).toBe( '3' );
		expect( firstDone ).not.toHaveBeenCalled();
		countdown.destroy();
	} );
} );
