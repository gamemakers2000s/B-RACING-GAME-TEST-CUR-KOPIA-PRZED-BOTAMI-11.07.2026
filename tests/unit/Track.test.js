import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildTrack } from '../../js/Track.js';

describe( 'buildTrack decoration instancing', () => {
	it( 'includes child transforms in each InstancedMesh matrix', () => {
		const scene = new THREE.Scene();
		const material = new THREE.MeshBasicMaterial();
		const trackGeometry = new THREE.BoxGeometry( 1, 1, 1 );
		const bareGeometry = new THREE.BoxGeometry( 1, 0.1, 1 );
		const treeGeometry = new THREE.ConeGeometry( 0.5, 2, 6 );

		const decoration = new THREE.Group();
		const bare = new THREE.Mesh( bareGeometry, material );
		const tree = new THREE.Mesh( treeGeometry, material );
		tree.position.set( 1.25, 0, - 2.5 );
		decoration.add( bare, tree );

		buildTrack(
			scene,
			{
				'track-straight': new THREE.Mesh( trackGeometry, material ),
				'decoration-empty-alt': decoration,
			},
			[ [ 0, 0, 'track-straight', 0 ] ],
			{ forestTrees: 'alt' },
		);

		/** @type {THREE.InstancedMesh | null} */
		let bareInstances = null;
		/** @type {THREE.InstancedMesh | null} */
		let treeInstances = null;
		scene.traverse( ( object ) => {
			if ( ! object.isInstancedMesh ) return;
			const instances = /** @type {THREE.InstancedMesh} */ ( object );
			if ( instances.geometry === bareGeometry ) bareInstances = instances;
			if ( instances.geometry === treeGeometry ) treeInstances = instances;
		} );

		expect( bareInstances ).not.toBeNull();
		expect( treeInstances ).not.toBeNull();
		expect( treeInstances?.count ).toBeGreaterThan( 0 );

		const bareMatrix = new THREE.Matrix4();
		const treeMatrix = new THREE.Matrix4();
		bareInstances?.getMatrixAt( 0, bareMatrix );
		treeInstances?.getMatrixAt( 0, treeMatrix );
		const barePosition = new THREE.Vector3().setFromMatrixPosition( bareMatrix );
		const treePosition = new THREE.Vector3().setFromMatrixPosition( treeMatrix );

		expect( treePosition.x - barePosition.x ).toBeCloseTo( 1.25, 6 );
		expect( treePosition.y - barePosition.y ).toBeCloseTo( 0, 6 );
		expect( treePosition.z - barePosition.z ).toBeCloseTo( - 2.5, 6 );
	} );
} );
