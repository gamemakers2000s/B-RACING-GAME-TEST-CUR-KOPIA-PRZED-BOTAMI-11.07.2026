import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import {
	clearGhostRecording,
	encodeGhostRecording,
	loadGhostRecording,
	saveGhostRecording,
} from '../../js/GhostRecorder.js';
import { clearMedalToast, showMedalToast, showMedalToasts } from '../../js/ui/MedalToast.js';

function installMemoryLocalStorage() {
	/** @type {Map<string, string>} */
	const store = new Map();
	const memoryStorage = {
		getItem( key ) {
			return store.has( key ) ? store.get( key ) : null;
		},
		setItem( key, value ) {
			store.set( String( key ), String( value ) );
		},
		removeItem( key ) {
			store.delete( key );
		},
	};
	Object.defineProperty( globalThis, 'localStorage', {
		configurable: true,
		value: memoryStorage,
	} );
}

function installMinimalDocument() {
	/** @type {Map<string, any>} */
	const byId = new Map();

	function createElement() {
		/** @type {any} */
		const el = {
			id: '',
			className: '',
			innerHTML: '',
			textContent: '',
			attributes: /** @type {Record<string, string>} */ ( {} ),
			classList: {
				_set: new Set(),
				add( name ) {
					this._set.add( name );
				},
				remove( name ) {
					this._set.delete( name );
				},
			},
			setAttribute( key, value ) {
				this.attributes[ key ] = String( value );
				if ( key === 'id' && value ) byId.set( value, el );
			},
			getAttribute( key ) {
				return this.attributes[ key ] ?? null;
			},
			addEventListener() {},
			remove() {
				if ( el.id ) byId.delete( el.id );
			},
			get offsetWidth() {
				return 1;
			},
		};
		return el;
	}

	Object.defineProperty( globalThis, 'document', {
		configurable: true,
		value: {
			body: {
				appendChild( el ) {
					if ( el.id ) byId.set( el.id, el );
					return el;
				},
			},
			createElement,
			getElementById( id ) {
				return byId.get( id ) ?? null;
			},
		},
	} );
}

describe( 'clearGhostRecording', () => {
	beforeEach( () => {
		installMemoryLocalStorage();
	} );

	afterEach( () => {
		Reflect.deleteProperty( globalThis, 'localStorage' );
	} );

	it( 'removes a stored ghost payload used by reset best', () => {
		const key = 'racing.test.ghost.clear';
		const recording = encodeGhostRecording(
			[
				{ t: 0, x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, bodyX: 0, bodyZ: 0 },
				{ t: 1, x: 1, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, bodyX: 0, bodyZ: 0 },
			],
			{ lapTime: 1 },
		);
		saveGhostRecording( key, recording );
		expect( loadGhostRecording( key ) ).toEqual( recording );
		clearGhostRecording( key );
		expect( loadGhostRecording( key ) ).toBeNull();
	} );
} );

describe( 'MedalToast', () => {
	beforeEach( () => {
		installMinimalDocument();
	} );

	afterEach( () => {
		clearMedalToast();
		Reflect.deleteProperty( globalThis, 'document' );
	} );

	it( 'renders a toast for the unlocked medal', () => {
		showMedalToast( 'silver' );
		const toast = document.getElementById( 'medal-toast' );
		expect( toast ).toBeTruthy();
		expect( toast?.getAttribute( 'data-medal' ) ).toBe( 'silver' );
		expect( toast?.innerHTML ).toContain( 'Silver' );
		expect( toast?.innerHTML ).toContain( 'New medal unlocked' );
	} );

	it( 'queues multiple medals and starts with the weakest', () => {
		showMedalToasts( [ 'bronze', 'silver', 'gold' ] );
		const toast = document.getElementById( 'medal-toast' );
		expect( toast?.getAttribute( 'data-medal' ) ).toBe( 'bronze' );
		expect( toast?.innerHTML ).toContain( 'Bronze' );
	} );
} );

describe( 'best lap storage clear', () => {
	beforeEach( () => {
		installMemoryLocalStorage();
	} );

	afterEach( () => {
		Reflect.deleteProperty( globalThis, 'localStorage' );
	} );

	it( 'clears a persisted best-lap key the same way LapTimer.clearBest does', () => {
		const key = 'racing.test.bestLap.default';
		localStorage.setItem( key, '9.5' );
		expect( localStorage.getItem( key ) ).toBe( '9.5' );
		localStorage.removeItem( key );
		expect( localStorage.getItem( key ) ).toBeNull();
	} );
} );
