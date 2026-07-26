/* global document, window, requestAnimationFrame */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const renderer = new THREE.WebGLRenderer( {
	alpha: true,
	antialias: true,
	preserveDrawingBuffer: true,
} );
renderer.setPixelRatio( 1 );
renderer.setSize( 480, 270, false );
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor( 0x000000, 0 );
document.body.appendChild( renderer.domElement );

const loader = new GLTFLoader();

async function loadVehicle( id ) {
	const gltf = await loader.loadAsync( `/models/${ id }.glb` );
	gltf.scene.traverse( ( child ) => {
		if ( /^kart-/.test( child.name ) ) child.name = 'body';
	} );
	return gltf.scene;
}

/** @type {Window & { renderVehiclePreview?: (id: string) => Promise<string>, __PREVIEW_READY__?: boolean }} */
const previewWindow = window;

previewWindow.renderVehiclePreview = async ( id ) => {
	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera( 27, 480 / 270, 0.01, 100 );
	const hemi = new THREE.HemisphereLight( 0xf5fbff, 0x143427, 2.6 );
	const key = new THREE.DirectionalLight( 0xffffff, 4.1 );
	key.position.set( - 4, 7, 6 );
	key.castShadow = true;
	const rim = new THREE.DirectionalLight( 0x77d8ff, 2.1 );
	rim.position.set( 6, 2, - 4 );
	scene.add( hemi, key, rim );

	const vehicle = await loadVehicle( id );
	vehicle.rotation.y = - Math.PI * 0.2;
	vehicle.traverse( ( child ) => {
		if ( child.isMesh ) {
			child.castShadow = true;
			child.receiveShadow = true;
			for ( const material of Array.isArray( child.material ) ? child.material : [ child.material ] ) {
				if ( material ) material.side = THREE.FrontSide;
			}
		}
	} );
	scene.add( vehicle );

	const box = new THREE.Box3().setFromObject( vehicle );
	const center = box.getCenter( new THREE.Vector3() );
	const size = box.getSize( new THREE.Vector3() );
	vehicle.position.sub( center );
	const maxSize = Math.max( size.x, size.y * 1.25, size.z );
	const distance = maxSize / ( 2 * Math.tan( THREE.MathUtils.degToRad( camera.fov * 0.5 ) ) ) * 0.64;
	camera.position.set( distance * 0.78, distance * 0.48, distance );
	camera.lookAt( 0, size.y * 0.02, 0 );
	camera.near = Math.max( 0.01, distance / 100 );
	camera.far = distance * 10;
	camera.updateProjectionMatrix();

	renderer.render( scene, camera );
	await new Promise( ( resolve ) => requestAnimationFrame( resolve ) );
	renderer.render( scene, camera );
	return renderer.domElement.toDataURL( 'image/webp', 0.78 );
};

previewWindow.__PREVIEW_READY__ = true;
