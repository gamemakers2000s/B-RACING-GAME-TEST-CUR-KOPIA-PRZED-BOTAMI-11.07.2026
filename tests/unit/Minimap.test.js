import { describe, expect, it } from 'vitest';
import {
	constrainMinimapPointToRoute,
	constrainMinimapPointToRouteInto,
	createMinimapProjection,
	formatMinimapMarkerAttrs,
	minimapHeadingDegrees,
	projectMinimapPoint,
	smoothMinimapPoint,
	smoothMinimapPointInto,
	snapMinimapPointToRoute,
	snapMinimapPointToRouteInto,
} from '../../js/ui/Minimap.js';

describe( 'minimap projection', () => {
	it( 'preserves aspect ratio and centers a wide track', () => {
		const projection = createMinimapProjection( [
			{ position: { x: -20, z: -5 } },
			{ position: { x: 20, z: 5 } },
		] );
		expect( projection ).not.toBeNull();
		const left = projectMinimapPoint( projection, { x: -20, z: -5 } );
		const right = projectMinimapPoint( projection, { x: 20, z: 5 } );
		expect( left.x ).toBeCloseTo( 12 );
		expect( right.x ).toBeCloseTo( 148 );
		expect( ( left.y + right.y ) / 2 ).toBeCloseTo( 52 );
	} );

	it( 'keeps a degenerate straight track finite', () => {
		const projection = createMinimapProjection( [
			{ position: { x: 5, z: 0 } },
			{ position: { x: 5, z: 30 } },
		] );
		const point = projectMinimapPoint( projection, { x: 5, z: 15 } );
		expect( point.x ).toBeCloseTo( 80 );
		expect( point.y ).toBeCloseTo( 52 );
		expect( Number.isFinite( projection.scale ) ).toBe( true );
	} );

	it( 'maps world yaw to the fixed screen orientation', () => {
		expect( minimapHeadingDegrees( 0 ) ).toBeCloseTo( 180 );
		expect( minimapHeadingDegrees( Math.PI / 2 ) ).toBeCloseTo( 90 );
		expect( minimapHeadingDegrees( Math.PI ) ).toBeCloseTo( 0 );
	} );

	it( 'snaps an off-track marker to the nearest route segment', () => {
		const point = snapMinimapPointToRoute(
			{ x: 4, y: 7 },
			[ { x: 0, y: 0 }, { x: 10, y: 0 } ],
		);
		expect( point ).toEqual( { x: 4, y: 0 } );
	} );

	it( 'writes snap results into an out object without allocating a new point', () => {
		const out = { x: -1, y: -1 };
		const result = snapMinimapPointToRouteInto(
			{ x: 4, y: 7 },
			[ { x: 0, y: 0 }, { x: 10, y: 0 } ],
			false,
			out,
		);
		expect( result ).toBe( out );
		expect( out ).toEqual( { x: 4, y: 0 } );
	} );

	it( 'includes the closing segment only for circuit routes', () => {
		const route = [
			{ x: 0, y: 0 },
			{ x: 10, y: 0 },
			{ x: 10, y: 10 },
			{ x: 0, y: 10 },
		];
		expect( snapMinimapPointToRoute( { x: - 2, y: 5 }, route, true ) )
			.toEqual( { x: 0, y: 5 } );
		expect( snapMinimapPointToRoute( { x: - 2, y: 5 }, route, false ) )
			.not.toEqual( { x: 0, y: 5 } );
	} );

	it( 'allows a small natural deviation before containing a marker near the route', () => {
		const route = [ { x: 0, y: 0 }, { x: 10, y: 0 } ];
		expect( constrainMinimapPointToRoute( { x: 4, y: 1.5 }, route, false, 2 ) )
			.toEqual( { x: 4, y: 1.5 } );
		expect( constrainMinimapPointToRoute( { x: 4, y: 7 }, route, false, 2 ) )
			.toEqual( { x: 4, y: 2 } );
	} );

	it( 'writes constrain results into an out object', () => {
		const out = { x: 0, y: 0 };
		constrainMinimapPointToRouteInto(
			{ x: 4, y: 7 },
			[ { x: 0, y: 0 }, { x: 10, y: 0 } ],
			false,
			2,
			out,
		);
		expect( out ).toEqual( { x: 4, y: 2 } );
	} );

	it( 'smooths ordinary movement but snaps immediately after a teleport', () => {
		expect( smoothMinimapPoint( { x: 0, y: 0 }, { x: 10, y: 0 }, 0.4, 32 ) )
			.toEqual( { x: 4, y: 0 } );
		expect( smoothMinimapPoint( { x: 0, y: 0 }, { x: 40, y: 0 }, 0.4, 32 ) )
			.toEqual( { x: 40, y: 0 } );
	} );

	it( 'writes smooth results into an out object', () => {
		const out = { x: 0, y: 0 };
		smoothMinimapPointInto( { x: 0, y: 0 }, { x: 10, y: 0 }, 0.4, 32, out );
		expect( out ).toEqual( { x: 4, y: 0 } );
	} );

	it( 'builds a stable marker attr key for dirty-checking SVG writes', () => {
		const a = formatMinimapMarkerAttrs( true, 12.345, 8.901 );
		const b = formatMinimapMarkerAttrs( true, 12.349, 8.904 );
		const c = formatMinimapMarkerAttrs( true, 12.4, 8.9 );
		expect( a ).toBe( b );
		expect( a ).not.toBe( c );
		expect( formatMinimapMarkerAttrs( false, 10, 20, 0 ) ).toContain( 't:' );
		expect( formatMinimapMarkerAttrs( true, 10, 20 ) ).toContain( 'c:' );
	} );
} );
