/** @typedef {'low' | 'medium' | 'high' | 'test' | 'auto'} QualityLevel */

/**
 * @typedef {{
 *   level: QualityLevel,
 *   maxDpr: number,
 *   shadowMapSize: number,
 *   shadowsEnabled: boolean,
 *   particlePoolSize: number,
 *   maxDriftSegments: number,
 *   autoQuality: boolean,
 * }} QualityProfile
 */

const PROFILES = {
	low: {
		level: 'low',
		maxDpr: 1,
		shadowMapSize: 2048,
		shadowsEnabled: true,
		particlePoolSize: 640,
		maxDriftSegments: 1024,
		autoQuality: false,
	},
	medium: {
		level: 'medium',
		maxDpr: 1.5,
		shadowMapSize: 4096,
		shadowsEnabled: true,
		particlePoolSize: 1280,
		maxDriftSegments: 4096,
		autoQuality: false,
	},
	high: {
		level: 'high',
		maxDpr: 2,
		shadowMapSize: 4096,
		shadowsEnabled: true,
		particlePoolSize: 1280,
		maxDriftSegments: 4096,
		autoQuality: false,
	},
	test: {
		level: 'test',
		maxDpr: 1,
		shadowMapSize: 2048,
		shadowsEnabled: true,
		particlePoolSize: 640,
		maxDriftSegments: 1024,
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
	if ( requested === 'low' || requested === 'medium' || requested === 'high' || requested === 'test' ) {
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
	light.shadow.mapSize.setScalar( size );
}
