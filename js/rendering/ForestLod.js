import * as THREE from 'three';
import { mergeStaticMeshes } from './mergeStaticMeshes.js';

/** Keep in sync with Track.js CELL_RAW / GRID_SCALE (avoid circular import). */
const CELL_RAW = 9.99;
const GRID_SCALE = 0.75;

/** @typedef {0 | 1 | 2} ForestBand */
export const BAND_NEAR = /** @type {const} */ ( 0 );
export const BAND_MID = /** @type {const} */ ( 1 );
export const BAND_FAR = /** @type {const} */ ( 2 );

export const FOREST_HYSTERESIS = 0.08;

/** Authored triangle counts per forest cell (single mesh GLBs). */
export const FOREST_BASELINE = {
	treesClassicTris: 1248,
	treesAltTris: 1526,
	groundTris: 662,
	/** default.json / customCells path — auto-fill pad only */
	instancesDefaultMap: 72,
	/** no customCells — DECO_CELLS + auto-fill */
	instancesNoMap: 242,
};

/** Half-diagonal of a cell in deco local space (conservative cull radius). */
export const FOREST_CELL_RADIUS_LOCAL = CELL_RAW * Math.SQRT1_2;

const _camLocal = new THREE.Vector3();
const _invDeco = new THREE.Matrix4();
const _dummy = new THREE.Object3D();
const _matrix = new THREE.Matrix4();

/**
 * @param {number} fogFarWorld
 * @param {number} forestLodFrac
 * @param {number} forestCullFrac
 * @param {number} [trackScale]
 * @param {number} [cellRadiusLocal]
 * @param {number} [cameraFarWorld]
 */
export function forestLodDistances(
	fogFarWorld,
	forestLodFrac,
	forestCullFrac,
	trackScale = GRID_SCALE,
	cellRadiusLocal = FOREST_CELL_RADIUS_LOCAL,
	cameraFarWorld = Infinity,
) {
	const scale = trackScale > 0 ? trackScale : GRID_SCALE;
	const fogFarLocal = fogFarWorld / scale;
	const camFarLocal = Number.isFinite( cameraFarWorld ) ? cameraFarWorld / scale : Infinity;
	const lodDist = fogFarLocal * forestLodFrac;
	const cullDist = Math.min( fogFarLocal * forestCullFrac + cellRadiusLocal, camFarLocal );
	const nearExit = lodDist;
	const nearEnter = lodDist * ( 1 - FOREST_HYSTERESIS );
	const cullExit = cullDist;
	const cullEnter = cullDist * ( 1 - FOREST_HYSTERESIS );
	return { lodDist, cullDist, nearExit, nearEnter, cullExit, cullEnter };
}

/**
 * @param {number} distance
 * @param {ForestBand} prevBand
 * @param {{ nearExit: number, nearEnter: number, cullExit: number, cullEnter: number }} thresholds
 * @returns {ForestBand}
 */
export function classifyForestBand( distance, prevBand, thresholds ) {
	const { nearExit, nearEnter, cullExit, cullEnter } = thresholds;

	if ( prevBand === BAND_NEAR ) {
		if ( distance >= nearExit ) {
			return distance >= cullExit ? BAND_FAR : BAND_MID;
		}
		return BAND_NEAR;
	}

	if ( prevBand === BAND_FAR ) {
		if ( distance <= cullEnter ) {
			return distance <= nearEnter ? BAND_NEAR : BAND_MID;
		}
		return BAND_FAR;
	}

	// MID
	if ( distance <= nearEnter ) return BAND_NEAR;
	if ( distance >= cullExit ) return BAND_FAR;
	return BAND_MID;
}

/**
 * @param {THREE.Object3D} src
 * @returns {THREE.Mesh[]}
 */
function collectMeshes( src ) {
	/** @type {THREE.Mesh[]} */
	const meshes = [];
	if ( ! src ) return meshes;
	src.updateMatrixWorld( true );
	src.traverse( ( child ) => {
		if ( child.isMesh ) meshes.push( /** @type {THREE.Mesh} */ ( child ) );
	} );
	return meshes;
}

/**
 * @param {THREE.Mesh} child
 * @param {number} capacity
 * @param {string | undefined} modelId
 * @param {{ castShadow: boolean, receiveShadow: boolean, role: string }} flags
 */
function createInstancedLayer( child, capacity, modelId, flags ) {
	const inst = new THREE.InstancedMesh( child.geometry, child.material, capacity );
	inst.instanceMatrix.setUsage( THREE.DynamicDrawUsage );
	inst.castShadow = flags.castShadow;
	inst.receiveShadow = flags.receiveShadow;
	inst.frustumCulled = true;
	inst.userData.forestLodRole = flags.role;
	inst.userData.skipShadowTraverse = true;
	if ( modelId ) inst.userData.modelId = modelId;
	inst.count = 0;
	inst.visible = false;
	return inst;
}

/**
 * @param {number[]} positions x,z,rotQ triples
 * @param {THREE.Mesh} child
 * @returns {Float32Array} 16 * N matrices
 */
function precomputeMatrices( positions, child ) {
	const count = positions.length / 3;
	const out = new Float32Array( count * 16 );
	const tmp = new THREE.Matrix4();
	for ( let i = 0; i < count; i ++ ) {
		_dummy.position.set( positions[ i * 3 ], 0.5, positions[ i * 3 + 1 ] );
		_dummy.rotation.y = positions[ i * 3 + 2 ] * Math.PI / 2;
		_dummy.updateMatrix();
		tmp.multiplyMatrices( _dummy.matrix, child.matrixWorld );
		tmp.toArray( out, i * 16 );
	}
	return out;
}

/**
 * Distance-banded forest instancing (near / mid / far-cull).
 */
export class ForestLod {

	/**
	 * @param {{
	 *   decoGroup: THREE.Group,
	 *   positions: number[],
	 *   groundModel: THREE.Object3D | undefined,
	 *   treesModel: THREE.Object3D | undefined,
	 *   treesLodModel?: THREE.Object3D | undefined,
	 *   groundModelId?: string,
	 *   treesModelId?: string,
	 *   treesLodModelId?: string,
	 *   forestLodFrac?: number,
	 *   forestCullFrac?: number,
	 *   decoCastShadow?: boolean,
	 * }} options
	 */
	constructor( options ) {
		this.decoGroup = options.decoGroup;
		this.positions = options.positions;
		this.count = options.positions.length / 3;
		this.forestLodFrac = options.forestLodFrac ?? 0.82;
		this.forestCullFrac = options.forestCullFrac ?? 1.0;
		const decoCastShadow = options.decoCastShadow !== false;
		this.fogFarWorld = 55;
		this.cameraFarWorld = 60;

		/** @type {ForestBand[]} */
		this.bands = new Array( this.count ).fill( BAND_NEAR );

		/** @type {THREE.InstancedMesh[]} */
		this._allMeshes = [];
		/** @type {{ mesh: THREE.InstancedMesh, matrices: Float32Array }[]} */
		this._groundLayers = [];
		/** @type {{ mesh: THREE.InstancedMesh, matrices: Float32Array }[]} */
		this._nearTreeLayers = [];
		/** @type {{ mesh: THREE.InstancedMesh, matrices: Float32Array }[]} */
		this._midTreeLayers = [];

		this._disposed = false;

		if ( this.count === 0 ) return;

		const groundMeshes = collectMeshes( options.groundModel );
		for ( const child of groundMeshes ) {
			const mesh = createInstancedLayer( child, this.count, options.groundModelId, {
				castShadow: false,
				receiveShadow: true,
				role: 'ground',
			} );
			const matrices = precomputeMatrices( this.positions, child );
			this._groundLayers.push( { mesh, matrices } );
			this._allMeshes.push( mesh );
			this.decoGroup.add( mesh );
		}

		const treesSrc = mergeStaticMeshes( options.treesModel ) ?? options.treesModel;
		const treeMeshes = collectMeshes( treesSrc );
		for ( const child of treeMeshes ) {
			const mesh = createInstancedLayer( child, this.count, options.treesModelId, {
				castShadow: decoCastShadow,
				receiveShadow: true,
				role: 'trees-near',
			} );
			const matrices = precomputeMatrices( this.positions, child );
			this._nearTreeLayers.push( { mesh, matrices } );
			this._allMeshes.push( mesh );
			this.decoGroup.add( mesh );
		}

		const lodMerged = mergeStaticMeshes( options.treesLodModel ?? treesSrc );
		const lodSrc = lodMerged ?? options.treesLodModel ?? treesSrc;
		const lodMeshes = collectMeshes( lodSrc );
		const lodId = options.treesLodModel
			? ( options.treesLodModelId ?? `${ options.treesModelId ?? 'decoration-forest-trees' }-lod` )
			: options.treesModelId;
		for ( let i = 0; i < lodMeshes.length; i ++ ) {
			const child = lodMeshes[ i ];
			const mesh = createInstancedLayer( child, this.count, lodId, {
				castShadow: false,
				receiveShadow: true,
				role: 'trees-mid',
			} );
			const matrixSrc = treeMeshes[ i ] ?? child;
			const matrices = precomputeMatrices( this.positions, options.treesLodModel ? child : matrixSrc );
			this._midTreeLayers.push( { mesh, matrices } );
			this._allMeshes.push( mesh );
			this.decoGroup.add( mesh );
		}

		// Bake / first paint: all cells near with full matrices.
		this._packAll( BAND_NEAR );
	}

	/**
	 * @param {{ forestLodFrac?: number, forestCullFrac?: number, fogFarWorld?: number, cameraFarWorld?: number }} params
	 */
	setParams( params ) {
		if ( params.forestLodFrac != null ) this.forestLodFrac = params.forestLodFrac;
		if ( params.forestCullFrac != null ) this.forestCullFrac = params.forestCullFrac;
		if ( params.fogFarWorld != null ) this.fogFarWorld = params.fogFarWorld;
		if ( params.cameraFarWorld != null ) this.cameraFarWorld = params.cameraFarWorld;
	}

	/**
	 * @param {THREE.Camera} camera
	 */
	update( camera ) {
		if ( this._disposed || this.count === 0 ) return;

		this.decoGroup.updateMatrixWorld( true );
		_invDeco.copy( this.decoGroup.matrixWorld ).invert();
		_camLocal.copy( camera.position ).applyMatrix4( _invDeco );

		const thresholds = forestLodDistances(
			this.fogFarWorld,
			this.forestLodFrac,
			this.forestCullFrac,
			GRID_SCALE,
			FOREST_CELL_RADIUS_LOCAL,
			this.cameraFarWorld,
		);

		let dirty = false;
		for ( let i = 0; i < this.count; i ++ ) {
			const dx = this.positions[ i * 3 ] - _camLocal.x;
			const dz = this.positions[ i * 3 + 1 ] - _camLocal.z;
			const dist = Math.sqrt( dx * dx + dz * dz );
			const next = classifyForestBand( dist, this.bands[ i ], thresholds );
			if ( next !== this.bands[ i ] ) {
				this.bands[ i ] = next;
				dirty = true;
			}
		}

		if ( dirty ) this._repack();
	}

	/**
	 * Force packing as if every cell is in `band` (used for init / tests).
	 * @param {ForestBand} band
	 */
	_packAll( band ) {
		for ( let i = 0; i < this.count; i ++ ) this.bands[ i ] = band;
		this._repack();
	}

	_repack() {
		this._packLayers( this._groundLayers, ( band ) => band !== BAND_FAR );
		this._packLayers( this._nearTreeLayers, ( band ) => band === BAND_NEAR );
		this._packLayers( this._midTreeLayers, ( band ) => band === BAND_MID );
	}

	/**
	 * @param {{ mesh: THREE.InstancedMesh, matrices: Float32Array }[]} layers
	 * @param {(band: ForestBand) => boolean} include
	 */
	_packLayers( layers, include ) {
		for ( const { mesh, matrices } of layers ) {
			let dst = 0;
			for ( let i = 0; i < this.count; i ++ ) {
				if ( ! include( this.bands[ i ] ) ) continue;
				_matrix.fromArray( matrices, i * 16 );
				mesh.setMatrixAt( dst, _matrix );
				dst ++;
			}
			mesh.count = dst;
			mesh.visible = dst > 0;
			mesh.instanceMatrix.needsUpdate = true;
			if ( dst > 0 ) mesh.computeBoundingSphere();
		}
	}

	/** @returns {{ near: number, mid: number, far: number }} */
	bandCounts() {
		let near = 0, mid = 0, far = 0;
		for ( const b of this.bands ) {
			if ( b === BAND_NEAR ) near ++;
			else if ( b === BAND_MID ) mid ++;
			else far ++;
		}
		return { near, mid, far };
	}

	dispose() {
		if ( this._disposed ) return;
		this._disposed = true;
		for ( const mesh of this._allMeshes ) {
			mesh.parent?.remove( mesh );
			mesh.dispose();
		}
		this._allMeshes.length = 0;
		this._groundLayers.length = 0;
		this._nearTreeLayers.length = 0;
		this._midTreeLayers.length = 0;
	}

}
