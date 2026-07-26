import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mergeStaticMeshes } from '../../js/rendering/mergeStaticMeshes.js';
import { ForestLod } from '../../js/rendering/ForestLod.js';

function countTris( root ) {
	let tris = 0;
	root.traverse( ( child ) => {
		if ( ! child.isMesh ) return;
		const idx = child.geometry.index;
		const pos = child.geometry.getAttribute( 'position' );
		if ( idx ) tris += idx.count / 3;
		else if ( pos ) tris += pos.count / 3;
	} );
	return Math.round( tris );
}

function countMeshes( root ) {
	let n = 0;
	root.traverse( ( child ) => {
		if ( child.isMesh ) n ++;
	} );
	return n;
}

describe( 'mergeStaticMeshes', () => {
	it( 'returns single-mesh roots unchanged', () => {
		const mesh = new THREE.Mesh( new THREE.BoxGeometry(), new THREE.MeshBasicMaterial() );
		expect( mergeStaticMeshes( mesh ) ).toBe( mesh );
	} );

	it( 'merges multiple meshes with shared material and baked offsets', () => {
		const mat = new THREE.MeshBasicMaterial( { color: 0x228833 } );
		const group = new THREE.Group();
		const a = new THREE.Mesh( new THREE.ConeGeometry( 0.5, 2, 6 ), mat );
		const b = new THREE.Mesh( new THREE.ConeGeometry( 0.5, 2, 6 ), mat );
		a.position.set( - 1, 0, 0 );
		b.position.set( 1, 0, 0 );
		group.add( a, b );

		const beforeTris = countTris( group );
		const merged = mergeStaticMeshes( group );
		expect( merged ).not.toBe( group );
		expect( countMeshes( merged ) ).toBe( 1 );
		expect( countTris( merged ) ).toBe( beforeTris );
	} );

	it( 'skips merge when materials are incompatible', () => {
		const group = new THREE.Group();
		group.add(
			new THREE.Mesh( new THREE.BoxGeometry(), new THREE.MeshBasicMaterial( { color: 0xff0000 } ) ),
			new THREE.Mesh( new THREE.BoxGeometry(), new THREE.MeshBasicMaterial( { color: 0x0000ff } ) ),
		);
		expect( mergeStaticMeshes( group ) ).toBe( group );
		expect( countMeshes( group ) ).toBe( 2 );
	} );
} );

describe( 'ForestLod multi-mesh trees', () => {
	it( 'collapses alt-style multi-mesh trees to one near InstancedMesh', () => {
		const mat = new THREE.MeshBasicMaterial();
		const trees = new THREE.Group();
		for ( let i = 0; i < 3; i ++ ) {
			const m = new THREE.Mesh( new THREE.ConeGeometry( 0.4, 1.5, 6 ), mat );
			m.position.set( i - 1, 0, 0 );
			trees.add( m );
		}
		const treesLod = new THREE.Group();
		for ( let i = 0; i < 3; i ++ ) {
			const m = new THREE.Mesh( new THREE.ConeGeometry( 0.3, 1, 4 ), mat );
			m.position.set( i - 1, 0, 0 );
			treesLod.add( m );
		}

		const deco = new THREE.Group();
		const lod = new ForestLod( {
			decoGroup: deco,
			positions: [ 0, 0, 0, 20, 0, 0 ],
			groundModel: new THREE.Mesh( new THREE.BoxGeometry( 1, 0.1, 1 ), mat ),
			treesModel: trees,
			treesLodModel: treesLod,
			treesModelId: 'decoration-forest-trees-alt',
			treesLodModelId: 'decoration-forest-trees-alt-lod',
		} );

		expect( lod._nearTreeLayers.length ).toBe( 1 );
		expect( lod._midTreeLayers.length ).toBe( 1 );
		expect( lod._nearTreeLayers[ 0 ].mesh.count ).toBe( 2 );
		lod.dispose();
	} );
} );
