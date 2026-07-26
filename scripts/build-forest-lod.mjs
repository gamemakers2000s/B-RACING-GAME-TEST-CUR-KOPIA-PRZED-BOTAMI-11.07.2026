/**
 * Build forest tree LOD1 GLBs: weld + simplify only (no Meshopt/Draco compression).
 * Restores Textures/colormap.png URI via fix-glb-colormap-uri.py.
 *
 * Usage: node scripts/build-forest-lod.mjs
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { weld, simplify, normals } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

const __dirname = path.dirname( fileURLToPath( import.meta.url ) );
const ROOT = path.resolve( __dirname, '..' );
const MODELS = path.join( ROOT, 'public', 'models' );
const FIX_PY = path.join( ROOT, 'scripts', 'fix-glb-colormap-uri.py' );

/** Target ~25–35% of source tris; assert within [minRatio, maxRatio]. */
const TARGET_RATIO = 0.30;
const MIN_RATIO = 0.18;
const MAX_RATIO = 0.45;
const BBOX_TOL = 0.35;

const JOBS = [
	{
		src: 'decoration-forest-trees-classic.glb',
		dst: 'decoration-forest-trees-classic-lod.glb',
		expectedSrcTris: 1248,
	},
	{
		src: 'decoration-forest-trees-alt.glb',
		dst: 'decoration-forest-trees-alt-lod.glb',
		expectedSrcTris: 1526,
	},
];

/**
 * @param {import('@gltf-transform/core').Document} document
 */
function countTris( document ) {
	let tris = 0;
	for ( const mesh of document.getRoot().listMeshes() ) {
		for ( const prim of mesh.listPrimitives() ) {
			const indices = prim.getIndices();
			if ( indices ) {
				tris += indices.getCount() / 3;
			} else {
				const pos = prim.getAttribute( 'POSITION' );
				if ( pos ) tris += pos.getCount() / 3;
			}
		}
	}
	return Math.round( tris );
}

/**
 * @param {import('@gltf-transform/core').Document} document
 * @returns {{ min: number[], max: number[] } | null}
 */
function meshBounds( document ) {
	let min = [ Infinity, Infinity, Infinity ];
	let max = [ - Infinity, - Infinity, - Infinity ];
	let found = false;
	for ( const mesh of document.getRoot().listMeshes() ) {
		for ( const prim of mesh.listPrimitives() ) {
			const pos = prim.getAttribute( 'POSITION' );
			if ( ! pos ) continue;
			found = true;
			const pmin = pos.getMin( [] );
			const pmax = pos.getMax( [] );
			for ( let i = 0; i < 3; i ++ ) {
				min[ i ] = Math.min( min[ i ], pmin[ i ] );
				max[ i ] = Math.max( max[ i ], pmax[ i ] );
			}
		}
	}
	return found ? { min, max } : null;
}

/**
 * @param {import('@gltf-transform/core').Document} document
 */
function assertNoCompression( document ) {
	const json = document.getRoot().listExtensionsUsed().map( ( e ) => e.extensionName );
	for ( const name of json ) {
		if ( /meshopt|draco/i.test( name ) ) {
			throw new Error( `Forbidden extension present: ${ name }` );
		}
	}
}

/**
 * @param {string} glbPath
 */
function assertColormapUri( glbPath ) {
	const buf = fs.readFileSync( glbPath );
	const jsonLen = buf.readUInt32LE( 12 );
	const json = JSON.parse( buf.subarray( 20, 20 + jsonLen ).toString( 'utf8' ) );
	const images = json.images ?? [];
	if ( images.length !== 1 ) {
		throw new Error( `${ path.basename( glbPath ) }: expected 1 image, got ${ images.length }` );
	}
	if ( images[ 0 ].uri !== 'Textures/colormap.png' ) {
		throw new Error( `${ path.basename( glbPath ) }: bad colormap URI ${ images[ 0 ].uri }` );
	}
	if ( json.extensionsUsed?.some( ( e ) => /meshopt|draco/i.test( e ) ) ) {
		throw new Error( `${ path.basename( glbPath ) }: compressed extensions in JSON` );
	}
	const mats = json.materials ?? [];
	const meshes = json.meshes ?? [];
	let prims = 0;
	for ( const mesh of meshes ) prims += ( mesh.primitives ?? [] ).length;
	return { materials: mats.length, primitives: prims };
}

async function buildOne( job ) {
	const srcPath = path.join( MODELS, job.src );
	const dstPath = path.join( MODELS, job.dst );
	if ( ! fs.existsSync( srcPath ) ) {
		throw new Error( `Missing source: ${ srcPath }` );
	}

	const io = new NodeIO();
	const srcDoc = await io.read( srcPath );
	const srcTris = countTris( srcDoc );
	const srcBounds = meshBounds( srcDoc );
	const srcMats = srcDoc.getRoot().listMaterials().length;
	const srcPrims = srcDoc.getRoot().listMeshes()
		.reduce( ( n, m ) => n + m.listPrimitives().length, 0 );

	if ( Math.abs( srcTris - job.expectedSrcTris ) > 8 ) {
		console.warn( `WARN ${ job.src }: tris ${ srcTris } (expected ~${ job.expectedSrcTris })` );
	}

	// Flat-shaded Kenney meshes share almost no verts (unique normals). Drop
	// non-position attributes so weld+simplify can actually reduce topology.
	for ( const mesh of srcDoc.getRoot().listMeshes() ) {
		for ( const prim of mesh.listPrimitives() ) {
			for ( const sem of [ 'NORMAL', 'TANGENT', 'COLOR_0' ] ) {
				const attr = prim.getAttribute( sem );
				if ( attr ) {
					prim.setAttribute( sem, null );
					if ( attr.listParents().length === 1 ) attr.dispose();
				}
			}
		}
	}

	await srcDoc.transform(
		weld( { overwrite: true } ),
		simplify( {
			simplifier: MeshoptSimplifier,
			ratio: TARGET_RATIO,
			error: 1,
			lockBorder: false,
		} ),
		normals( { overwrite: true } ),
	);

	assertNoCompression( srcDoc );
	const dstTris = countTris( srcDoc );
	const ratio = dstTris / srcTris;
	if ( ratio < MIN_RATIO || ratio > MAX_RATIO ) {
		throw new Error(
			`${ job.dst }: tris ratio ${ ratio.toFixed( 3 ) } (${ dstTris }/${ srcTris }) outside [${ MIN_RATIO }, ${ MAX_RATIO }]`,
		);
	}

	const dstBounds = meshBounds( srcDoc );
	if ( srcBounds && dstBounds ) {
		for ( let i = 0; i < 3; i ++ ) {
			const span = Math.max( 1e-6, srcBounds.max[ i ] - srcBounds.min[ i ] );
			const dMin = Math.abs( dstBounds.min[ i ] - srcBounds.min[ i ] ) / span;
			const dMax = Math.abs( dstBounds.max[ i ] - srcBounds.max[ i ] ) / span;
			if ( dMin > BBOX_TOL || dMax > BBOX_TOL ) {
				throw new Error(
					`${ job.dst }: bbox axis ${ i } drifted (dMin=${ dMin.toFixed( 3 ) }, dMax=${ dMax.toFixed( 3 ) })`,
				);
			}
		}
	}

	await io.write( dstPath, srcDoc );

	const py = spawnSync( 'python', [ FIX_PY, job.dst ], { cwd: ROOT, encoding: 'utf8' } );
	if ( py.status !== 0 ) {
		throw new Error( `fix-glb-colormap-uri failed for ${ job.dst }:\n${ py.stdout }\n${ py.stderr }` );
	}

	const meta = assertColormapUri( dstPath );
	if ( meta.materials !== srcMats ) {
		throw new Error( `${ job.dst }: materials ${ meta.materials } != src ${ srcMats }` );
	}
	if ( meta.primitives !== srcPrims ) {
		throw new Error( `${ job.dst }: primitives ${ meta.primitives } != src ${ srcPrims }` );
	}

	console.log(
		`OK ${ job.dst }: ${ srcTris } → ${ dstTris } tris (${ ( ratio * 100 ).toFixed( 1 ) }%), mats=${ meta.materials }, prims=${ meta.primitives }`,
	);
}

async function main() {
	await MeshoptSimplifier.ready;
	for ( const job of JOBS ) {
		await buildOne( job );
	}
}

main().catch( ( err ) => {
	console.error( err );
	process.exit( 1 );
} );
