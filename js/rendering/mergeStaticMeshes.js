import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * @param {THREE.Material} a
 * @param {THREE.Material} b
 */
function materialsCompatible( a, b ) {
	if ( a === b ) return true;
	if ( ! a || ! b ) return false;
	const mapA = /** @type {THREE.MeshStandardMaterial} */ ( a ).map;
	const mapB = /** @type {THREE.MeshStandardMaterial} */ ( b ).map;
	if ( mapA && mapB && mapA === mapB ) return true;
	const colorA = /** @type {THREE.MeshStandardMaterial} */ ( a ).color;
	const colorB = /** @type {THREE.MeshStandardMaterial} */ ( b ).color;
	if ( ! mapA && ! mapB && colorA && colorB && colorA.getHex() === colorB.getHex() ) return true;
	return false;
}

/**
 * Bake child mesh transforms into one Mesh when there are multiple meshes
 * sharing a material (e.g. decoration-forest-trees-alt = 7× tree-alt).
 * Returns the original root when merge is unnecessary or impossible.
 *
 * @param {THREE.Object3D | undefined | null} root
 * @returns {THREE.Object3D | undefined | null}
 */
export function mergeStaticMeshes( root ) {
	if ( ! root ) return root;

	root.updateMatrixWorld( true );

	/** @type {THREE.Mesh[]} */
	const meshes = [];
	root.traverse( ( child ) => {
		if ( child.isMesh ) meshes.push( /** @type {THREE.Mesh} */ ( child ) );
	} );

	if ( meshes.length <= 1 ) return root;

	const material = meshes[ 0 ].material;
	if ( Array.isArray( material ) ) return root;

	for ( let i = 1; i < meshes.length; i ++ ) {
		const other = meshes[ i ].material;
		if ( Array.isArray( other ) || ! materialsCompatible( material, other ) ) return root;
	}

	/** @type {THREE.BufferGeometry[]} */
	const geos = [];
	for ( const mesh of meshes ) {
		const geo = mesh.geometry.clone();
		geo.applyMatrix4( mesh.matrixWorld );
		geos.push( geo );
	}

	const merged = mergeGeometries( geos, false );
	for ( const geo of geos ) geo.dispose();

	if ( ! merged ) return root;

	merged.computeBoundingSphere();
	merged.computeBoundingBox();

	const out = new THREE.Mesh( merged, material );
	out.name = root.name ? `${ root.name }-merged` : 'merged-static';
	out.updateMatrixWorld( true );
	return out;
}
