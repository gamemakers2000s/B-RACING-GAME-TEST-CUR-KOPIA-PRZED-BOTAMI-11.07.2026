import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { disableThreeSpatialAutoSync } from '../../js/Audio.js';

describe( 'disableThreeSpatialAutoSync', () => {

	it( 'prevents custom updateMatrixWorld side effects (Three panner ramps)', () => {

		const object = new THREE.Object3D();
		const ramp = vi.fn();
		object.updateMatrixWorld = function ( force ) {

			THREE.Object3D.prototype.updateMatrixWorld.call( this, force );
			ramp();

		};

		disableThreeSpatialAutoSync( object );
		object.position.set( 10, 0, 20 );
		object.updateMatrixWorld( true );

		expect( ramp ).not.toHaveBeenCalled();
		expect( object.matrixWorld.elements[ 12 ] ).toBe( 10 );
		expect( object.matrixWorld.elements[ 14 ] ).toBe( 20 );

	} );

	it( 'still updates world matrix when parents move', () => {

		const parent = new THREE.Object3D();
		const child = new THREE.Object3D();
		parent.add( child );
		disableThreeSpatialAutoSync( child );

		parent.position.set( 5, 0, - 3 );
		child.position.set( 1, 0, 0 );
		child.updateWorldMatrix( true, false );

		const world = new THREE.Vector3();
		child.getWorldPosition( world );
		expect( world.x ).toBeCloseTo( 6 );
		expect( world.z ).toBeCloseTo( - 3 );

	} );

} );
