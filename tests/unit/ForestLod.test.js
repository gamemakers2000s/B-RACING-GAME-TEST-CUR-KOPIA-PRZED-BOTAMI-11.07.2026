import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
	BAND_FAR,
	BAND_MID,
	BAND_NEAR,
	FOREST_BASELINE,
	ForestLod,
	classifyForestBand,
	forestLodDistances,
} from '../../js/rendering/ForestLod.js';
import { buildTrack, TRACK_CELLS } from '../../js/Track.js';
import { getQualityProfile } from '../../js/rendering/QualitySettings.js';

describe( 'FOREST_BASELINE', () => {
	it( 'documents both instance counts and authored tris', () => {
		expect( FOREST_BASELINE.instancesDefaultMap ).toBe( 72 );
		expect( FOREST_BASELINE.instancesNoMap ).toBe( 242 );
		expect( FOREST_BASELINE.treesClassicTris ).toBe( 1248 );
		expect( FOREST_BASELINE.treesAltTris ).toBe( 1526 );
		expect( FOREST_BASELINE.groundTris ).toBe( 662 );
	} );
} );

describe( 'classifyForestBand hysteresis', () => {
	const thresholds = forestLodDistances( 64, 0.82, 1.0, 0.75, 7.06, 60 );

	it( 'near exits at nearExit and re-enters only below nearEnter', () => {
		expect( classifyForestBand( thresholds.nearExit - 0.01, BAND_NEAR, thresholds ) ).toBe( BAND_NEAR );
		expect( classifyForestBand( thresholds.nearExit, BAND_NEAR, thresholds ) ).toBe( BAND_MID );
		expect( classifyForestBand( thresholds.nearEnter + 0.01, BAND_MID, thresholds ) ).toBe( BAND_MID );
		expect( classifyForestBand( thresholds.nearEnter, BAND_MID, thresholds ) ).toBe( BAND_NEAR );
	} );

	it( 'far exits at cullExit and re-enters only below cullEnter', () => {
		expect( classifyForestBand( thresholds.cullExit - 0.01, BAND_MID, thresholds ) ).toBe( BAND_MID );
		expect( classifyForestBand( thresholds.cullExit, BAND_MID, thresholds ) ).toBe( BAND_FAR );
		expect( classifyForestBand( thresholds.cullEnter + 0.01, BAND_FAR, thresholds ) ).toBe( BAND_FAR );
		expect( classifyForestBand( thresholds.cullEnter, BAND_FAR, thresholds ) ).toBe( BAND_MID );
	} );

	it( 'crossing both ways does not flicker at the same distance', () => {
		/** @type {0 | 1 | 2} */
		let band = /** @type {0 | 1 | 2} */ ( BAND_NEAR );
		const outward = [ 10, thresholds.nearExit - 1, thresholds.nearExit, thresholds.cullExit - 1, thresholds.cullExit ];
		for ( const d of outward ) band = classifyForestBand( d, band, thresholds );
		expect( band ).toBe( BAND_FAR );

		const inward = [ thresholds.cullExit, thresholds.cullEnter + 0.5, thresholds.cullEnter, thresholds.nearEnter + 0.5, thresholds.nearEnter ];
		for ( const d of inward ) band = classifyForestBand( d, band, thresholds );
		expect( band ).toBe( BAND_NEAR );

		// Sit in the hysteresis gap: same mid distance from near and from far must stay mid.
		band = BAND_NEAR;
		band = classifyForestBand( thresholds.nearExit, band, thresholds );
		expect( band ).toBe( BAND_MID );
		const gap = ( thresholds.nearEnter + thresholds.nearExit ) / 2;
		expect( classifyForestBand( gap, band, thresholds ) ).toBe( BAND_MID );
	} );
} );

describe( 'QualitySettings forest fracs', () => {
	it( 'test profile matches medium forest distances', () => {
		const test = getQualityProfile( 'test' );
		const medium = getQualityProfile( 'medium' );
		expect( test.forestLodFrac ).toBe( medium.forestLodFrac );
		expect( test.forestCullFrac ).toBe( medium.forestCullFrac );
	} );

	it( 'low is tighter than high', () => {
		const low = getQualityProfile( 'low' );
		const high = getQualityProfile( 'high' );
		expect( low.forestLodFrac ).toBeLessThan( high.forestLodFrac );
		expect( low.forestCullFrac ).toBeLessThan( high.forestCullFrac );
	} );
} );

function makeForestModels() {
	const material = new THREE.MeshBasicMaterial();
	const ground = new THREE.Mesh( new THREE.BoxGeometry( 1, 0.1, 1 ), material );
	const trees = new THREE.Mesh( new THREE.ConeGeometry( 0.5, 2, 6 ), material );
	const treesLod = new THREE.Mesh( new THREE.ConeGeometry( 0.4, 1.5, 4 ), material );
	return {
		'track-straight': new THREE.Mesh( new THREE.BoxGeometry( 1, 1, 1 ), material ),
		'decoration-forest-ground': ground,
		'decoration-forest-trees-classic': trees,
		'decoration-forest-trees-classic-lod': treesLod,
		'decoration-forest-trees-alt': trees,
		'decoration-forest-trees-alt-lod': treesLod,
	};
}

describe( 'ForestLod controller', () => {
	it( 'packs near on init and updates bands from camera', () => {
		const deco = new THREE.Group();
		const positions = [
			0, 0, 0,
			40, 0, 0,
			120, 0, 0,
		];
		const material = new THREE.MeshBasicMaterial();
		const ground = new THREE.Mesh( new THREE.BoxGeometry( 1, 0.1, 1 ), material );
		const trees = new THREE.Mesh( new THREE.ConeGeometry( 0.5, 2, 6 ), material );
		const treesLod = new THREE.Mesh( new THREE.ConeGeometry( 0.4, 1.5, 4 ), material );

		const lod = new ForestLod( {
			decoGroup: deco,
			positions,
			groundModel: ground,
			treesModel: trees,
			treesLodModel: treesLod,
			groundModelId: 'decoration-forest-ground',
			treesModelId: 'decoration-forest-trees-classic',
			treesLodModelId: 'decoration-forest-trees-classic-lod',
			forestLodFrac: 0.82,
			forestCullFrac: 1.0,
		} );

		expect( lod.bandCounts() ).toEqual( { near: 3, mid: 0, far: 0 } );
		expect( lod._nearTreeLayers[ 0 ].mesh.count ).toBe( 3 );
		expect( lod._nearTreeLayers[ 0 ].mesh.castShadow ).toBe( true );
		expect( lod._midTreeLayers[ 0 ].mesh.castShadow ).toBe( false );
		expect( lod._groundLayers[ 0 ].mesh.castShadow ).toBe( false );
		expect( lod._midTreeLayers[ 0 ].mesh.userData.modelId ).toBe( 'decoration-forest-trees-classic-lod' );

		lod.setParams( { fogFarWorld: 60, cameraFarWorld: 60, forestLodFrac: 0.82, forestCullFrac: 1.0 } );
		const camera = new THREE.PerspectiveCamera();
		camera.position.set( 0, 5, 0 );
		deco.updateMatrixWorld( true );
		lod.update( camera );

		const counts = lod.bandCounts();
		expect( counts.near + counts.mid + counts.far ).toBe( 3 );
		expect( counts.far ).toBeGreaterThan( 0 );

		lod.dispose();
		expect( deco.children.length ).toBe( 0 );
		expect( lod._allMeshes.length ).toBe( 0 );
	} );

	it( 'dispose is idempotent', () => {
		const deco = new THREE.Group();
		const lod = new ForestLod( {
			decoGroup: deco,
			positions: [ 0, 0, 0 ],
			groundModel: new THREE.Mesh( new THREE.BoxGeometry(), new THREE.MeshBasicMaterial() ),
			treesModel: new THREE.Mesh( new THREE.BoxGeometry(), new THREE.MeshBasicMaterial() ),
		} );
		lod.dispose();
		lod.dispose();
		expect( deco.children.length ).toBe( 0 );
	} );
} );

describe( 'buildTrack forest LOD integration', () => {
	it( 'returns forestLod and uses 242 cells without customCells', () => {
		const scene = new THREE.Scene();
		const { forestLod, root } = buildTrack( scene, makeForestModels(), null, {
			forestTrees: 'classic',
			forestLodFrac: 0.82,
			forestCullFrac: 1.0,
			forestPad: 3,
		} );
		expect( root.name ).toBe( 'track-root' );
		expect( forestLod ).not.toBeNull();
		expect( forestLod?.count ).toBe( FOREST_BASELINE.instancesNoMap );
		forestLod?.dispose();
	} );

	it( 'uses 72 cells with TRACK_CELLS as customCells (default map path)', () => {
		const scene = new THREE.Scene();
		const { forestLod } = buildTrack( scene, makeForestModels(), TRACK_CELLS, {
			forestTrees: 'alt',
			forestLodFrac: 0.82,
			forestCullFrac: 1.0,
			forestPad: 3,
		} );
		expect( forestLod?.count ).toBe( FOREST_BASELINE.instancesDefaultMap );
		const mid = forestLod?._midTreeLayers[ 0 ]?.mesh;
		expect( mid?.userData.modelId ).toBe( 'decoration-forest-trees-alt-lod' );
		forestLod?.dispose();
	} );

	it( 'forestPad 2 yields fewer forest cells than pad 3', () => {
		const sceneA = new THREE.Scene();
		const sceneB = new THREE.Scene();
		const opts = { forestTrees: 'classic', forestLodFrac: 0.82, forestCullFrac: 1.0 };
		const a = buildTrack( sceneA, makeForestModels(), TRACK_CELLS, { ...opts, forestPad: 3 } );
		const b = buildTrack( sceneB, makeForestModels(), TRACK_CELLS, { ...opts, forestPad: 2 } );
		expect( a.forestLod?.count ).toBe( FOREST_BASELINE.instancesDefaultMap );
		expect( b.forestLod?.count ).toBeLessThan( a.forestLod?.count ?? 0 );
		a.forestLod?.dispose();
		b.forestLod?.dispose();
	} );

	it( 'forestKeepFrac 0.5 keeps about half the cells of pad 2 full density', () => {
		const sceneFull = new THREE.Scene();
		const sceneHalf = new THREE.Scene();
		const opts = { forestTrees: 'classic', forestLodFrac: 0.82, forestCullFrac: 1.0, forestPad: 2 };
		const full = buildTrack( sceneFull, makeForestModels(), TRACK_CELLS, { ...opts, forestKeepFrac: 1 } );
		const half = buildTrack( sceneHalf, makeForestModels(), TRACK_CELLS, { ...opts, forestKeepFrac: 0.5 } );
		const fullCount = full.forestLod?.count ?? 0;
		const halfCount = half.forestLod?.count ?? 0;
		expect( fullCount ).toBeGreaterThan( 0 );
		expect( halfCount ).toBeGreaterThan( 0 );
		expect( halfCount ).toBeLessThan( fullCount );
		expect( halfCount ).toBeGreaterThanOrEqual( Math.floor( fullCount * 0.35 ) );
		expect( halfCount ).toBeLessThanOrEqual( Math.ceil( fullCount * 0.65 ) );
		full.forestLod?.dispose();
		half.forestLod?.dispose();
	} );

	it( 'skips shadow traverse override on forest LOD meshes', () => {
		const scene = new THREE.Scene();
		const { forestLod } = buildTrack( scene, makeForestModels(), null, {
			forestTrees: 'classic',
			forestPad: 3,
		} );
		const near = forestLod?._nearTreeLayers[ 0 ]?.mesh;
		const ground = forestLod?._groundLayers[ 0 ]?.mesh;
		expect( near?.castShadow ).toBe( true );
		expect( ground?.castShadow ).toBe( false );
		forestLod?.dispose();
	} );

	it( 'disables castShadow on empty/tents when decoCastShadow is false', () => {
		const scene = new THREE.Scene();
		const material = new THREE.MeshBasicMaterial();
		buildTrack(
			scene,
			{
				...makeForestModels(),
				'decoration-empty': new THREE.Mesh( new THREE.BoxGeometry( 1, 0.2, 1 ), material ),
			},
			TRACK_CELLS,
			{ forestTrees: 'classic', forestPad: 3, decoCastShadow: false },
		);
		/** @type {THREE.InstancedMesh[]} */
		const empties = [];
		scene.traverse( ( obj ) => {
			if ( obj.isInstancedMesh && obj.userData.modelId === 'decoration-empty' ) {
				empties.push( /** @type {THREE.InstancedMesh} */ ( obj ) );
			}
		} );
		expect( empties.length ).toBeGreaterThan( 0 );
		for ( const mesh of empties ) {
			expect( mesh.castShadow ).toBe( false );
			expect( mesh.userData.skipShadowTraverse ).toBe( true );
		}
	} );

	it( 'disables castShadow on near trees and track pieces when decoCastShadow is false', () => {
		const scene = new THREE.Scene();
		const material = new THREE.MeshBasicMaterial();
		const { forestLod } = buildTrack(
			scene,
			{
				...makeForestModels(),
				'track-finish': new THREE.Mesh( new THREE.BoxGeometry( 1, 1, 1 ), material ),
				'track-corner': new THREE.Mesh( new THREE.BoxGeometry( 1, 1, 1 ), material ),
				'track-bump': new THREE.Mesh( new THREE.BoxGeometry( 1, 1, 1 ), material ),
			},
			TRACK_CELLS,
			{ forestTrees: 'classic', forestPad: 3, decoCastShadow: false },
		);
		const near = forestLod?._nearTreeLayers[ 0 ]?.mesh;
		expect( near?.castShadow ).toBe( false );
		expect( forestLod?._groundLayers[ 0 ]?.mesh.castShadow ).toBe( false );

		/** @type {THREE.Mesh[]} */
		const finishMeshes = [];
		/** @type {THREE.Mesh[]} */
		const trackMeshes = [];
		scene.traverse( ( obj ) => {
			if ( ! obj.isMesh || obj.isInstancedMesh ) return;
			const id = obj.userData.modelId;
			if ( id === 'track-finish' ) finishMeshes.push( /** @type {THREE.Mesh} */ ( obj ) );
			if ( typeof id === 'string' && id.startsWith( 'track-' ) ) {
				trackMeshes.push( /** @type {THREE.Mesh} */ ( obj ) );
			}
		} );
		expect( finishMeshes.length ).toBeGreaterThan( 0 );
		expect( trackMeshes.length ).toBeGreaterThan( 0 );
		for ( const mesh of trackMeshes ) {
			expect( mesh.castShadow ).toBe( false );
			expect( mesh.receiveShadow ).toBe( true );
		}
		forestLod?.dispose();
	} );
} );
