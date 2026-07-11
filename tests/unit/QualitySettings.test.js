import { describe, expect, it } from 'vitest';
import { resolveQualityLevel, getQualityProfile, resolveQualityProfile } from '../../js/rendering/QualitySettings.js';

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
		expect( getQualityProfile( 'low', 3 ).maxDpr ).toBe( 1 );
		expect( getQualityProfile( 'medium', 3 ).maxDpr ).toBe( 1.5 );
		expect( getQualityProfile( 'high', 3 ).maxDpr ).toBe( 2 );
		expect( getQualityProfile( 'test', 3 ).maxDpr ).toBe( 1 );
		expect( resolveQualityProfile( { quality: 'auto' }, 3 ).maxDpr ).toBeLessThanOrEqual( 2 );
	} );
} );
