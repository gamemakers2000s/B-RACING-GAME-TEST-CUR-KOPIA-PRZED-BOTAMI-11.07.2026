/** @typedef {'superLow' | 'low' | 'medium' | 'high' | 'test' | 'auto'} QualityLevel */

/**
 * @typedef {{
 *   level: QualityLevel,
 *   maxDpr: number,
 *   shadowMapSize: number,
 *   shadowsEnabled: boolean,
 *   bloomEnabled: boolean,
 *   antialias: boolean,
 *   decoCastShadow: boolean,
 *   forestPad: number,
 *   forestKeepFrac: number,
 *   lightProbeStep: number,
 *   particlePoolSize: number,
 *   maxDriftSegments: number,
 *   forestLodFrac: number,
 *   forestCullFrac: number,
 *   autoQuality: boolean,
 * }} QualityProfile
 */

const PROFILES = {
	superLow: {
		level: 'superLow',
		maxDpr: 1.5,
		shadowMapSize: 2048,
		shadowsEnabled: true,
		bloomEnabled: false,
		antialias: false,
		decoCastShadow: false,
		forestPad: 2,
		forestKeepFrac: 0.5,
		lightProbeStep: 6,
		particlePoolSize: 640,
		maxDriftSegments: 1024,
		forestLodFrac: 0.72,
		forestCullFrac: 0.95,
		autoQuality: false,
	},
	low: {
		level: 'low',
		maxDpr: 1.5,
		shadowMapSize: 2048,
		shadowsEnabled: true,
		bloomEnabled: false,
		antialias: false,
		decoCastShadow: false,
		forestPad: 2,
		forestKeepFrac: 1,
		lightProbeStep: 6,
		particlePoolSize: 640,
		maxDriftSegments: 1024,
		forestLodFrac: 0.72,
		forestCullFrac: 0.95,
		autoQuality: false,
	},
	medium: {
		level: 'medium',
		maxDpr: 1.5,
		shadowMapSize: 4096,
		shadowsEnabled: true,
		bloomEnabled: true,
		antialias: true,
		decoCastShadow: true,
		forestPad: 3,
		forestKeepFrac: 1,
		lightProbeStep: 4,
		particlePoolSize: 1280,
		maxDriftSegments: 4096,
		forestLodFrac: 0.82,
		forestCullFrac: 1.00,
		autoQuality: false,
	},
	high: {
		level: 'high',
		maxDpr: 2,
		shadowMapSize: 4096,
		shadowsEnabled: true,
		bloomEnabled: true,
		antialias: true,
		decoCastShadow: true,
		forestPad: 3,
		forestKeepFrac: 1,
		lightProbeStep: 4,
		particlePoolSize: 1280,
		maxDriftSegments: 4096,
		forestLodFrac: 0.90,
		forestCullFrac: 1.05,
		autoQuality: false,
	},
	test: {
		level: 'test',
		maxDpr: 1,
		shadowMapSize: 2048,
		shadowsEnabled: true,
		bloomEnabled: false,
		antialias: false,
		decoCastShadow: false,
		forestPad: 2,
		forestKeepFrac: 1,
		lightProbeStep: 6,
		particlePoolSize: 640,
		maxDriftSegments: 1024,
		// Match medium forest LOD distances for determinism / acceptance.
		forestLodFrac: 0.82,
		forestCullFrac: 1.00,
		autoQuality: false,
	},
};

/**
 * @param {{ test?: boolean, quality?: string }} runtime
 * @param {number} [devicePixelRatio]
 * @returns {QualityLevel}
 */
export function resolveQualityLevel( runtime, devicePixelRatio = globalThis.devicePixelRatio ?? 1 ) {
	if ( runtime.test ) return 'test';

	const requested = runtime.quality;
	if (
		requested === 'superLow'
		|| requested === 'low'
		|| requested === 'medium'
		|| requested === 'high'
		|| requested === 'test'
	) {
		return requested;
	}

	if ( requested !== 'default' && requested !== 'auto' ) {
		return 'medium';
	}

	// auto: pick from device without ever using uncapped DPR
	if ( devicePixelRatio <= 1.25 ) return 'low';
	if ( devicePixelRatio <= 2 ) return 'medium';
	return 'high';
}

/**
 * @param {QualityLevel} level
 * @param {number} [devicePixelRatio]
 * @returns {QualityProfile}
 */
export function getQualityProfile( level, devicePixelRatio = globalThis.devicePixelRatio ?? 1 ) {
	const base = PROFILES[ level ] ?? PROFILES.medium;
	const maxDpr = Math.min( devicePixelRatio, base.maxDpr );
	return {
		...base,
		maxDpr,
		autoQuality: level === 'auto',
	};
}

/**
 * @param {{ test?: boolean, quality?: string }} runtime
 * @param {number} [devicePixelRatio]
 * @returns {QualityProfile}
 */
export function resolveQualityProfile( runtime, devicePixelRatio = globalThis.devicePixelRatio ?? 1 ) {
	const level = resolveQualityLevel( runtime, devicePixelRatio );
	return getQualityProfile( level, devicePixelRatio );
}

/**
 * Cap pixel ratio to 1× when the separate "Lower resolution" preference is on.
 * @param {QualityProfile} profile
 * @param {boolean} reduceResolution
 * @returns {QualityProfile}
 */
export function applyReduceResolutionCap( profile, reduceResolution ) {
	if ( ! reduceResolution ) return profile;
	return {
		...profile,
		maxDpr: Math.min( profile.maxDpr, 1 ),
	};
}

/**
 * @param {import('three').WebGLRenderer} renderer
 * @param {QualityProfile} profile
 * @param {number} [devicePixelRatio]
 */
export function applyRendererQuality( renderer, profile, devicePixelRatio = globalThis.devicePixelRatio ?? 1 ) {
	const dpr = Math.min( devicePixelRatio, profile.maxDpr );
	renderer.setPixelRatio( dpr );
	renderer.shadowMap.enabled = profile.shadowsEnabled;
}

/**
 * @param {import('three').DirectionalLight} light
 * @param {QualityProfile} profile
 */
export function applyShadowQuality( light, profile ) {
	const size = profile.shadowMapSize;
	light.castShadow = profile.shadowsEnabled;
	if ( light.shadow.mapSize.x !== size || light.shadow.mapSize.y !== size ) {
		light.shadow.mapSize.setScalar( size );
		if ( light.shadow.map ) {
			light.shadow.map.dispose();
			light.shadow.map = null;
		}
	}
}
