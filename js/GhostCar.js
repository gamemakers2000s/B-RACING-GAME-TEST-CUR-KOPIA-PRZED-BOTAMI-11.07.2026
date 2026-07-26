import * as THREE from 'three';
import { stampModelId } from './debug/ModelGeometryStats.js';

const GHOST_OPACITY = 0.55;
const GHOST_TINT = 0x22d3ee;

/**
 * Visual-only translucent clone of the player vehicle.
 */
export class GhostCar {

	/**
	 * @param {THREE.Scene} scene
	 * @param {THREE.Object3D} sourceModel
	 * @param {string} [modelId]
	 */
	constructor( scene, sourceModel, modelId ) {
		this.scene = scene;
		this.root = new THREE.Group();
		this.root.name = 'ghost-car';
		this.root.userData.isGhost = true;
		/** @type {THREE.Object3D | null} */
		this.bodyNode = null;

		const model = sourceModel.clone( true );
		const id = modelId ?? sourceModel.userData?.modelId;
		if ( id ) stampModelId( model, id );
		this.root.add( model );
		this._findBody( model );
		this._ghostifyMaterials( model );
		this.root.visible = false;
		scene.add( this.root );
	}

	/**
	 * @param {import('./GhostRecorder.js').GhostPose} pose
	 */
	setPose( pose ) {
		this.root.position.set( pose.x, pose.y, pose.z );
		this.root.quaternion.set( pose.qx, pose.qy, pose.qz, pose.qw );
		if ( this.bodyNode ) {
			this.bodyNode.rotation.x = pose.bodyX;
			this.bodyNode.rotation.z = pose.bodyZ;
		}
	}

	/**
	 * @param {boolean} visible
	 */
	setVisible( visible ) {
		this.root.visible = visible;
	}

	dispose() {
		this.root.removeFromParent();
		this.root.traverse( ( child ) => {
			if ( ! child.isMesh ) return;
			const materials = Array.isArray( child.material ) ? child.material : [ child.material ];
			for ( const material of materials ) {
				material?.dispose?.();
			}
		} );
		this.root = null;
		this.bodyNode = null;
		this.scene = null;
	}

	/**
	 * @param {THREE.Object3D} root
	 */
	_findBody( root ) {
		root.traverse( ( child ) => {
			if ( child.name.toLowerCase() === 'body' ) {
				child.rotation.order = 'YXZ';
				this.bodyNode = child;
			}
		} );
	}

	/**
	 * @param {THREE.Object3D} root
	 */
	_ghostifyMaterials( root ) {
		root.traverse( ( child ) => {
			if ( ! child.isMesh || ! child.material ) return;
			const materials = Array.isArray( child.material ) ? child.material : [ child.material ];
			const next = materials.map( ( material ) => {
				const cloned = material.clone();
				cloned.transparent = true;
				cloned.opacity = GHOST_OPACITY;
				cloned.depthWrite = false;
				if ( 'color' in cloned && cloned.color ) {
					cloned.color.lerp( new THREE.Color( GHOST_TINT ), 0.45 );
				}
				cloned.needsUpdate = true;
				return cloned;
			} );
			child.material = Array.isArray( child.material ) ? next : next[ 0 ];
			child.castShadow = false;
			child.receiveShadow = false;
		} );
	}

}
