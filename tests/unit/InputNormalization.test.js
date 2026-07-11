import { describe, expect, it } from 'vitest';
import { createEmptyInput, normalizedToLegacy, legacyToNormalized, clampNormalizedInput } from '../../js/core/InputFormat.js';

describe( 'Input normalization', () => {
	it( 'maps throttle to forward legacy z', () => {
		const legacy = normalizedToLegacy( {
			...createEmptyInput( 'test' ),
			throttle: 1,
		} );
		expect( legacy.z ).toBe( 1 );
		expect( legacy.x ).toBe( 0 );
	} );

	it( 'maps reverse to negative legacy z', () => {
		const legacy = normalizedToLegacy( {
			...createEmptyInput( 'test' ),
			reverse: 1,
		} );
		expect( legacy.z ).toBe( - 1 );
	} );

	it( 'round-trips legacy keyboard input', () => {
		const normalized = legacyToNormalized( { x: - 0.5, z: 0.8, touchActive: false }, 'keyboard' );
		expect( normalized.steer ).toBe( - 0.5 );
		expect( normalized.throttle ).toBe( 0.8 );
		expect( normalized.source ).toBe( 'keyboard' );
	} );

	it( 'clamps channels to valid ranges', () => {
		const clamped = clampNormalizedInput( {
			steer: 2,
			throttle: 2,
			brake: - 1,
			reverse: 5,
			restartPressed: false,
			pausePressed: false,
			source: 'test',
		} );
		expect( clamped.steer ).toBe( 1 );
		expect( clamped.throttle ).toBe( 1 );
		expect( clamped.brake ).toBe( 0 );
		expect( clamped.reverse ).toBe( 1 );
	} );
} );
