import { describe, expect, it } from 'vitest';
import {
	DEFAULT_GRAPHICS_QUALITY,
	hasExplicitRuntimeQuality,
	normalizeGraphicsQuality,
} from '../../js/settings/GraphicsQuality.js';

describe( 'GraphicsQuality', () => {
	it( 'normalizes known ids and falls back to auto', () => {
		expect( normalizeGraphicsQuality( 'superLow' ) ).toBe( 'superLow' );
		expect( normalizeGraphicsQuality( 'low' ) ).toBe( 'low' );
		expect( normalizeGraphicsQuality( 'medium' ) ).toBe( 'medium' );
		expect( normalizeGraphicsQuality( 'high' ) ).toBe( 'high' );
		expect( normalizeGraphicsQuality( 'auto' ) ).toBe( 'auto' );
		expect( normalizeGraphicsQuality( 'nope' ) ).toBe( DEFAULT_GRAPHICS_QUALITY );
		expect( normalizeGraphicsQuality( null ) ).toBe( 'auto' );
	} );

	it( 'detects explicit URL quality overrides', () => {
		expect( hasExplicitRuntimeQuality( 'superLow' ) ).toBe( true );
		expect( hasExplicitRuntimeQuality( 'low' ) ).toBe( true );
		expect( hasExplicitRuntimeQuality( 'test' ) ).toBe( true );
		expect( hasExplicitRuntimeQuality( 'default' ) ).toBe( false );
		expect( hasExplicitRuntimeQuality( 'auto' ) ).toBe( false );
	} );
} );
