import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const sharedColormap = new THREE.TextureLoader().load( 'models/Textures/colormap.png' );
sharedColormap.colorSpace = THREE.SRGBColorSpace;
sharedColormap.flipY = false;

class SharedColorMapPlugin {

	constructor( parser ) {

		this.parser = parser;
		this.name = 'SHARED_COLORMAP';

	}

	loadTexture( textureIndex ) {

		const json = this.parser.json;
		const textureDef = json.textures[ textureIndex ];
		const sourceDef = json.images[ textureDef.source ];

		if ( sourceDef.uri === 'Textures/colormap.png' ) {

			return Promise.resolve( sharedColormap );

		}

		return null;

	}

}

/** @extends {GLTFLoader} */
export class ColorMapGLTFLoader extends GLTFLoader {

	constructor( manager ) {

		super( manager );
		// @ts-expect-error GLTFLoader plugin register() exists at runtime; bundled types omit it
		this.register( ( parser ) => new SharedColorMapPlugin( parser ) );

	}

}
