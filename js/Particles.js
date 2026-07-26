import * as THREE from 'three';

const DEFAULT_POOL_SIZE = 1280;
const PARTICLES_PER_EMIT = 3;
const EMIT_JITTER = 0.15;
const BASE_SIZE = 1;
const MAX_LIFE = 2.5;
const INV_MAX_LIFE = 1 / MAX_LIFE;

const _blPos = new THREE.Vector3();
const _brPos = new THREE.Vector3();

export class SmokeTrails {

	/**
	 * @param {THREE.Scene} scene
	 * @param {{ rng?: import('./core/SeededRandom.js').SeededRandom, poolSize?: number }} [options]
	 */
	constructor( scene, options = {} ) {

		this._rng = options.rng ?? null;
		this.poolSize = Math.max( 64, options.poolSize ?? DEFAULT_POOL_SIZE );

		const positions = new Float32Array( this.poolSize * 3 );
		const opacities = new Float32Array( this.poolSize );
		const sizes = new Float32Array( this.poolSize );

		const geometry = new THREE.BufferGeometry();

		const posAttr = new THREE.BufferAttribute( positions, 3 );
		posAttr.setUsage( THREE.DynamicDrawUsage );
		geometry.setAttribute( 'position', posAttr );

		const opacityAttr = new THREE.BufferAttribute( opacities, 1 );
		opacityAttr.setUsage( THREE.DynamicDrawUsage );
		geometry.setAttribute( 'aOpacity', opacityAttr );

		const sizeAttr = new THREE.BufferAttribute( sizes, 1 );
		sizeAttr.setUsage( THREE.DynamicDrawUsage );
		geometry.setAttribute( 'aSize', sizeAttr );

		const map = new THREE.TextureLoader().load( 'sprites/smoke.png' );

		const material = new THREE.PointsMaterial( {
			map,
			color: 0x5E5F6B,
			size: 1,
			sizeAttenuation: true,
			transparent: true,
			depthWrite: false,
		} );

		// PointsMaterial has no per-vertex size or alpha, so inject attributes
		// and fold them into gl_PointSize and diffuseColor.a.
		material.onBeforeCompile = ( shader ) => {

			shader.vertexShader = 'attribute float aSize;\nattribute float aOpacity;\nvarying float vOpacity;\n' + shader.vertexShader;
			shader.vertexShader = shader.vertexShader.replace(
				'void main() {',
				'void main() {\n\tvOpacity = aOpacity;'
			);
			shader.vertexShader = shader.vertexShader.replace(
				'gl_PointSize = size;',
				'gl_PointSize = size * aSize;'
			);

			shader.fragmentShader = 'varying float vOpacity;\n' + shader.fragmentShader;
			shader.fragmentShader = shader.fragmentShader.replace(
				'vec4 diffuseColor = vec4( diffuse, opacity );',
				'vec4 diffuseColor = vec4( diffuse, opacity * vOpacity );'
			);

		};

		const points = new THREE.Points( geometry, material );
		points.frustumCulled = false;
		scene.add( points );

		this.posAttr = posAttr;
		this.opacityAttr = opacityAttr;
		this.sizeAttr = sizeAttr;
		this.positions = positions;
		this.opacities = opacities;
		this.sizes = sizes;

		this.particles = [];

		for ( let i = 0; i < this.poolSize; i ++ ) {

			this.particles.push( {
				life: 0,
				velocity: new THREE.Vector3(),
				initialSize: 0,
			} );

		}

		this.emitIndex = 0;

	}

	clear() {

		for ( let i = 0; i < this.poolSize; i ++ ) {

			this.particles[ i ].life = 0;
			this.opacities[ i ] = 0;
			this.sizes[ i ] = 0;

		}

		this.emitIndex = 0;
		this.posAttr.needsUpdate = true;
		this.opacityAttr.needsUpdate = true;
		this.sizeAttr.needsUpdate = true;

	}

	/**
	 * Age the pool and emit from one or more vehicles that are drifting.
	 * @param {number} dt
	 * @param {{
	 *   driftIntensity: number,
	 *   container: THREE.Object3D,
	 *   wheelBL?: THREE.Object3D | null,
	 *   wheelBR?: THREE.Object3D | null,
	 * } | Array<{
	 *   driftIntensity: number,
	 *   container: THREE.Object3D,
	 *   wheelBL?: THREE.Object3D | null,
	 *   wheelBR?: THREE.Object3D | null,
	 * }>} vehicles
	 */
	update( dt, vehicles ) {

		const list = Array.isArray( vehicles ) ? vehicles : [ vehicles ];
		let emitted = false;

		for ( const vehicle of list ) {

			if ( ! vehicle || vehicle.driftIntensity <= 0.7 ) continue;

			const roadY = vehicle.container.position.y + 0.05;
			const bl = vehicle.wheelBL ? vehicle.wheelBL.getWorldPosition( _blPos ) : null;
			const br = vehicle.wheelBR ? vehicle.wheelBR.getWorldPosition( _brPos ) : null;

			for ( let i = 0; i < PARTICLES_PER_EMIT; i ++ ) {

				if ( bl ) this.emitAt( bl.x, roadY, bl.z );
				if ( br ) this.emitAt( br.x, roadY, br.z );

			}

			emitted = true;

		}

		let aliveCount = 0;
		const damping = 1 - dt;

		for ( let i = 0; i < this.poolSize; i ++ ) {

			const p = this.particles[ i ];
			if ( p.life <= 0 ) continue;

			p.life -= dt;

			if ( p.life <= 0 ) {

				this.opacities[ i ] = 0;
				aliveCount ++;
				continue;

			}

			const t = 1 - p.life * INV_MAX_LIFE;

			p.velocity.multiplyScalar( damping );

			const posIdx = i * 3;
			this.positions[ posIdx ] += p.velocity.x * dt;
			this.positions[ posIdx + 1 ] += p.velocity.y * dt;
			this.positions[ posIdx + 2 ] += p.velocity.z * dt;

			this.opacities[ i ] = ( 1 - t ) * 0.25;
			this.sizes[ i ] = p.initialSize * ( 0.5 + t * 2.5 );

			aliveCount ++;

		}

		if ( emitted || aliveCount > 0 ) {

			this.posAttr.needsUpdate = true;
			this.opacityAttr.needsUpdate = true;
			this.sizeAttr.needsUpdate = true;

		}

	}

	emitAt( x, y, z ) {

		const rand = () => this._rng ? this._rng.next() : Math.random();

		const i = this.emitIndex;
		this.emitIndex = ( i + 1 ) % this.poolSize;

		const p = this.particles[ i ];

		const posIdx = i * 3;
		this.positions[ posIdx ] = x + ( rand() - 0.5 ) * EMIT_JITTER;
		this.positions[ posIdx + 1 ] = y + rand() * EMIT_JITTER;
		this.positions[ posIdx + 2 ] = z + ( rand() - 0.5 ) * EMIT_JITTER;

		p.initialSize = BASE_SIZE * ( 0.5 + rand() * 0.5 );

		p.velocity.set(
			( rand() - 0.5 ) * 0.2,
			0.5 + rand() * 0.5,
			( rand() - 0.5 ) * 0.2
		);

		p.life = MAX_LIFE;

	}

}
