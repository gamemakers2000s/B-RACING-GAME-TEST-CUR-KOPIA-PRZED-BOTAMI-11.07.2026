import { describe, expect, it } from 'vitest';
import {
	resolveQualityLevel,
	getQualityProfile,
	resolveQualityProfile,
	applyReduceResolutionCap,
} from '../../js/rendering/QualitySettings.js';

const baseRuntime = {
	test: false,
	quality: 'default',
};

describe( 'QualitySettings', () => {
	it( 'caps DPR in test mode', () => {
		const profile = resolveQualityProfile( { ...baseRuntime, test: true }, 3 );
		expect( profile.level ).toBe( 'test' );
		expect( profile.maxDpr ).toBe( 1 );
	} );

	it( 'never exceeds high profile DPR cap', () => {
		const profile = getQualityProfile( 'high', 4 );
		expect( profile.maxDpr ).toBe( 2 );
	} );

	it( 'auto picks medium on typical desktop DPR', () => {
		expect( resolveQualityLevel( baseRuntime, 1.5 ) ).toBe( 'medium' );
	} );

	it( 'low profile reduces particle pool and drift segments', () => {
		const profile = getQualityProfile( 'low', 1 );
		expect( profile.particlePoolSize ).toBeLessThan( 1280 );
		expect( profile.maxDriftSegments ).toBeLessThan( 4096 );
	} );

	it( 'caps DPR per quality level', () => {
		expect( getQualityProfile( 'low', 3 ).maxDpr ).toBe( 1.5 );
		expect( getQualityProfile( 'medium', 3 ).maxDpr ).toBe( 1.5 );
		expect( getQualityProfile( 'high', 3 ).maxDpr ).toBe( 2 );
		expect( getQualityProfile( 'test', 3 ).maxDpr ).toBe( 1 );
		expect( resolveQualityProfile( { quality: 'auto' }, 3 ).maxDpr ).toBeLessThanOrEqual( 2 );
	} );

	it( 'Lower resolution preference caps maxDpr to 1', () => {
		const low = getQualityProfile( 'low', 3 );
		expect( applyReduceResolutionCap( low, false ).maxDpr ).toBe( 1.5 );
		expect( applyReduceResolutionCap( low, true ).maxDpr ).toBe( 1 );
		expect( applyReduceResolutionCap( getQualityProfile( 'high', 3 ), true ).maxDpr ).toBe( 1 );
	} );

	it( 'exposes forest LOD distance fracs on every profile', () => {
		for ( const level of /** @type {const} */ ( [ 'superLow', 'low', 'medium', 'high', 'test' ] ) ) {
			const profile = getQualityProfile( level );
			expect( profile.forestLodFrac ).toBeGreaterThan( 0 );
			expect( profile.forestCullFrac ).toBeGreaterThan( profile.forestLodFrac );
		}
	} );

	it( 'disables bloom on superLow, low and test', () => {
		expect( getQualityProfile( 'superLow' ).bloomEnabled ).toBe( false );
		expect( getQualityProfile( 'low' ).bloomEnabled ).toBe( false );
		expect( getQualityProfile( 'test' ).bloomEnabled ).toBe( false );
		expect( getQualityProfile( 'medium' ).bloomEnabled ).toBe( true );
		expect( getQualityProfile( 'high' ).bloomEnabled ).toBe( true );
	} );

	it( 'superLow, low and test tighten AA, deco shadows, forest pad, and probes', () => {
		for ( const level of /** @type {const} */ ( [ 'superLow', 'low', 'test' ] ) ) {
			const profile = getQualityProfile( level );
			expect( profile.antialias ).toBe( false );
			expect( profile.decoCastShadow ).toBe( false );
			expect( profile.forestPad ).toBe( 2 );
			expect( profile.lightProbeStep ).toBe( 6 );
		}
		const medium = getQualityProfile( 'medium' );
		expect( medium.antialias ).toBe( true );
		expect( medium.decoCastShadow ).toBe( true );
		expect( medium.forestPad ).toBe( 3 );
		expect( medium.lightProbeStep ).toBe( 4 );
	} );

	it( 'superLow keeps half the forest cells versus low', () => {
		const superLow = getQualityProfile( 'superLow' );
		const low = getQualityProfile( 'low' );
		expect( superLow.forestPad ).toBe( low.forestPad );
		expect( superLow.forestKeepFrac ).toBe( 0.5 );
		expect( low.forestKeepFrac ).toBe( 1 );
		expect( resolveQualityLevel( { quality: 'superLow' } ) ).toBe( 'superLow' );
	} );

	it( 'auto never picks superLow', () => {
		expect( resolveQualityLevel( baseRuntime, 1 ) ).toBe( 'low' );
		expect( resolveQualityLevel( baseRuntime, 1.5 ) ).toBe( 'medium' );
		expect( resolveQualityLevel( baseRuntime, 3 ) ).toBe( 'high' );
	} );
} );
