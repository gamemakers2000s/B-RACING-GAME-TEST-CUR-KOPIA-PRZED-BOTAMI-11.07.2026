import { afterEach, describe, expect, it } from 'vitest';
import { clearPracticeResetFx, playPracticeResetFx } from '../../js/ui/PracticeResetFx.js';

function installMinimalDocument() {
	/** @type {Map<string, any>} */
	const byId = new Map();

	function createElement() {
		/** @type {any} */
		const el = {
			id: '',
			className: '',
			dataset: /** @type {Record<string, string>} */ ( {} ),
			offsetWidth: 1,
			attributes: /** @type {Record<string, string>} */ ( {} ),
			classList: {
				_set: new Set(),
				add( name ) {
					this._set.add( name );
				},
				remove( name ) {
					this._set.delete( name );
				},
				contains( name ) {
					return this._set.has( name );
				},
			},
			setAttribute( key, value ) {
				this.attributes[ key ] = String( value );
				if ( key === 'id' && value ) byId.set( value, el );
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

	/** @type {any[]} */
	const children = [];
	const body = {
		appendChild( node ) {
			children.push( node );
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

describe( 'PracticeResetFx', () => {
	afterEach( () => {
		clearPracticeResetFx();
	} );

	it( 'creates overlay and plays flash class', () => {
		installMinimalDocument();
		playPracticeResetFx();
		const el = globalThis.document.getElementById( 'practice-reset-fx' );
		expect( el ).toBeTruthy();
		expect( el?.className ).toBe( 'practice-reset-fx' );
		expect( el?.classList.contains( 'is-playing' ) ).toBe( true );
		expect( el?.dataset.testid ).toBe( 'practice-reset-fx' );
	} );

	it( 'restarts animation on repeated play', () => {
		installMinimalDocument();
		playPracticeResetFx();
		const el = globalThis.document.getElementById( 'practice-reset-fx' );
		el?.classList.add( 'is-playing' );
		playPracticeResetFx();
		expect( el?.classList.contains( 'is-playing' ) ).toBe( true );
	} );

	it( 'clears overlay from the document', () => {
		installMinimalDocument();
		playPracticeResetFx();
		clearPracticeResetFx();
		expect( globalThis.document.getElementById( 'practice-reset-fx' ) ).toBeNull();
	} );
} );
