import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RaceHud, raceHudStandingsKey } from '../../js/ui/RaceHud.js';

/**
 * Minimal document stub so RaceHud can mount without jsdom.
 * @returns {{ restore: () => void, listInnerHtmlWrites: () => number }}
 */
function installRaceHudDocument() {
	/** @type {Map<string, any>} */
	const byId = new Map();
	/** @type {any[]} */
	const bodyChildren = [];
	let listInnerHtmlWrites = 0;

	function createElement( tagName ) {
		/** @type {Record<string, any>} */
		const childrenBySelector = {};
		/** @type {any} */
		const el = {
			tagName: String( tagName ).toUpperCase(),
			id: '',
			className: '',
			hidden: false,
			dataset: {},
			style: {},
			_textContent: '',
			_innerHTML: '',
			get textContent() {
				return this._textContent;
			},
			set textContent( value ) {
				this._textContent = String( value );
			},
			get innerHTML() {
				return this._innerHTML;
			},
			set innerHTML( value ) {
				this._innerHTML = String( value );
				if ( this.className.includes( 'race-hud__list' ) || this.dataset?.testid === 'race-standings' ) {
					listInnerHtmlWrites ++;
				}
				// Seed querySelector targets used by RaceHud._createDom.
				if ( String( value ).includes( 'race-hud__position' ) ) {
					childrenBySelector[ '.race-hud__position' ] = createChild( 'race-hud__position', 'race-position' );
					childrenBySelector[ '.race-hud__lap' ] = createChild( 'race-hud__lap', 'race-lap' );
					childrenBySelector[ '.race-hud__progress' ] = Object.assign(
						createChild( 'race-hud__progress', 'race-progress' ),
						{ hidden: true },
					);
					childrenBySelector[ '.race-hud__progress-fill' ] = createChild(
						'race-hud__progress-fill',
						'race-progress-fill',
					);
					const list = createChild( 'race-hud__list', 'race-standings' );
					Object.defineProperty( list, 'innerHTML', {
						configurable: true,
						get() {
							return this._innerHTML;
						},
						set( next ) {
							this._innerHTML = String( next );
							listInnerHtmlWrites ++;
						},
					} );
					childrenBySelector[ '.race-hud__list' ] = list;
				}
			},
			setAttribute() {},
			querySelector( selector ) {
				return childrenBySelector[ selector ] ?? null;
			},
			appendChild( child ) {
				bodyChildren.push( child );
				if ( child?.id ) byId.set( child.id, child );
				return child;
			},
			remove() {
				if ( this.id ) byId.delete( this.id );
				const index = bodyChildren.indexOf( this );
				if ( index >= 0 ) bodyChildren.splice( index, 1 );
			},
		};
		return el;
	}

	function createChild( className, testId ) {
		return {
			className,
			dataset: { testid: testId },
			textContent: '',
			hidden: false,
			style: {},
			_innerHTML: '',
			setAttribute() {},
		};
	}

	const previousDocument = globalThis.document;
	Object.defineProperty( globalThis, 'document', {
		configurable: true,
		value: {
			getElementById( id ) {
				return byId.get( id ) ?? null;
			},
			createElement,
			body: {
				appendChild( child ) {
					bodyChildren.push( child );
					if ( child?.id ) byId.set( child.id, child );
					return child;
				},
			},
		},
	} );

	return {
		listInnerHtmlWrites: () => listInnerHtmlWrites,
		restore() {
			Object.defineProperty( globalThis, 'document', {
				configurable: true,
				value: previousDocument,
			} );
		},
	};
}

describe( 'raceHudStandingsKey', () => {
	it( 'fingerprints order, ids, labels, and player flag', () => {
		expect( raceHudStandingsKey( [
			{ position: 1, id: 0, label: 'You', isPlayer: true },
			{ position: 2, id: 1, label: 'Bot 1' },
		] ) ).toBe( '1:0:You:1|2:1:Bot 1:0' );
	} );

	it( 'changes when standings reorder', () => {
		const a = raceHudStandingsKey( [
			{ position: 1, id: 0, label: 'You', isPlayer: true },
			{ position: 2, id: 1, label: 'Bot 1' },
		] );
		const b = raceHudStandingsKey( [
			{ position: 1, id: 1, label: 'Bot 1' },
			{ position: 2, id: 0, label: 'You', isPlayer: true },
		] );
		expect( a ).not.toBe( b );
	} );
} );

describe( 'RaceHud dirty updates', () => {
	/** @type {ReturnType<typeof installRaceHudDocument>} */
	let doc;
	/** @type {RaceHud} */
	let hud;

	beforeEach( () => {
		doc = installRaceHudDocument();
		hud = new RaceHud();
	} );

	afterEach( () => {
		hud.destroy();
		doc.restore();
	} );

	it( 'rebuilds standings innerHTML only when the fingerprint changes', () => {
		const standings = [
			{ position: 1, id: 0, label: 'You', isPlayer: true },
			{ position: 2, id: 1, label: 'Bot 1' },
		];
		const state = {
			playerPosition: 1,
			fieldSize: 2,
			currentLap: 1,
			totalLaps: 3,
			layout: /** @type {const} */ ( 'circuit' ),
			standings,
		};

		hud.update( state );
		const afterFirst = doc.listInnerHtmlWrites();
		expect( afterFirst ).toBeGreaterThan( 0 );

		hud.update( state );
		hud.update( { ...state, progress: 0.5 } );
		expect( doc.listInnerHtmlWrites() ).toBe( afterFirst );

		hud.update( {
			...state,
			standings: [
				{ position: 1, id: 1, label: 'Bot 1' },
				{ position: 2, id: 0, label: 'You', isPlayer: true },
			],
		} );
		expect( doc.listInnerHtmlWrites() ).toBe( afterFirst + 1 );
	} );

	it( 'skips position and lap textContent writes when unchanged', () => {
		const state = {
			playerPosition: 2,
			fieldSize: 4,
			currentLap: 2,
			totalLaps: 3,
			layout: /** @type {const} */ ( 'circuit' ),
			standings: [],
		};
		hud.update( state );
		expect( hud.positionEl?.textContent ).toBe( 'P2 / 4' );
		expect( hud.lapEl?.textContent ).toBe( 'LAP 2 / 3' );

		hud.positionEl.textContent = 'CHANGED';
		hud.lapEl.textContent = 'CHANGED';
		hud.update( state );
		expect( hud.positionEl.textContent ).toBe( 'CHANGED' );
		expect( hud.lapEl.textContent ).toBe( 'CHANGED' );

		hud.update( { ...state, playerPosition: 1, currentLap: 3 } );
		expect( hud.positionEl.textContent ).toBe( 'P1 / 4' );
		expect( hud.lapEl.textContent ).toBe( 'FINAL LAP 3 / 3' );
	} );
} );
