import { describe, expect, it } from 'vitest';
import {
	DEFAULT_SPEED_UNIT,
	SPEED_UNITS,
	convertSpeed,
	formatSpeedValue,
	getSpeedUnitLabel,
	horizontalSpeed,
	isSpeedUnit,
	normalizeSpeedUnit,
} from '../../js/ui/SpeedUnits.js';

describe( 'SpeedUnits', () => {
	it( 'defines a strict closed unit set', () => {
		expect( SPEED_UNITS ).toEqual( { KMH: 'kmh', MPH: 'mph' } );
		expect( DEFAULT_SPEED_UNIT ).toBe( 'kmh' );
		expect( isSpeedUnit( 'kmh' ) ).toBe( true );
		expect( isSpeedUnit( 'mph' ) ).toBe( true );
		expect( isSpeedUnit( 'KMH' ) ).toBe( false );
	} );

	it.each( [
		[ 'kmh', 'kmh' ],
		[ 'mph', 'mph' ],
		[ 'KMH', 'kmh' ],
		[ null, 'kmh' ],
		[ undefined, 'kmh' ],
		[ '', 'kmh' ],
		[ 'unknown', 'kmh' ],
	] )( 'normalizes %s to %s', ( input, expected ) => {
		expect( normalizeSpeedUnit( input ) ).toBe( expected );
	} );

	it( 'uses horizontal velocity and ignores the vertical axis', () => {
		expect( horizontalSpeed( { x: 3, y: 500, z: 4 } ) ).toBe( 5 );
		expect( horizontalSpeed( { x: Number.NaN, z: 4 } ) ).toBe( 0 );
	} );

	it( 'converts zero and metres per second to both supported units', () => {
		expect( convertSpeed( 0, 'kmh' ) ).toBe( 0 );
		expect( convertSpeed( 0, 'mph' ) ).toBe( 0 );
		expect( convertSpeed( 10, 'kmh' ) ).toBe( 36 );
		expect( convertSpeed( 10, 'mph' ) ).toBeCloseTo( 22.369, 3 );
	} );

	it( 'rounds, clamps, and applies the stationary deadzone', () => {
		expect( formatSpeedValue( 35.4 / 3.6, 'kmh' ) ).toBe( 35 );
		expect( formatSpeedValue( 35.5 / 3.6, 'kmh' ) ).toBe( 36 );
		expect( formatSpeedValue( -10, 'kmh' ) ).toBe( 0 );
		expect( formatSpeedValue( 0.149, 'kmh' ) ).toBe( 0 );
		expect( formatSpeedValue( 10_000, 'kmh' ) ).toBe( 999 );
	} );

	it( 'formats display values and labels', () => {
		expect( formatSpeedValue( 0, 'kmh' ) ).toBe( 0 );
		expect( formatSpeedValue( 10, 'kmh' ) ).toBe( 36 );
		expect( formatSpeedValue( 10, 'mph' ) ).toBe( 22 );
		expect( getSpeedUnitLabel( 'kmh' ) ).toBe( 'km/h' );
		expect( getSpeedUnitLabel( 'mph' ) ).toBe( 'mph' );
	} );
} );
