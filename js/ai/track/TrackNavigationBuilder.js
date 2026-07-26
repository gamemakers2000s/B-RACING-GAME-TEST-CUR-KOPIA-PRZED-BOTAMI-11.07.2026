import { calculateTrackCurvature } from './TrackCurvatureCalculator.js';
import { calculateTrackHash } from './TrackHash.js';
import { TrackNavigationModel } from './TrackNavigationModel.js';
import { sampleTrackPath } from './TrackPathSampler.js';
import { buildTrackSpeedProfile } from './TrackSpeedProfileBuilder.js';
import { validateTrackTopology } from './TrackTopologyValidator.js';
import { normalizeTrackLayout } from '../../maps/TrackValidator.js';

const navigationCache = new Map();

export class TrackNavigationError extends Error {

	constructor( message, diagnostics = [] ) {
		super( message );
		this.name = 'TrackNavigationError';
		this.diagnostics = diagnostics;
	}

}

function inputCacheKey( id, layout, cells, checkpoints, spacing ) {
	let key = `${ id }|${ layout }|${ spacing }|`;
	for ( const cell of cells ) key += `${ cell[ 0 ] },${ cell[ 1 ] },${ cell[ 2 ] },${ cell[ 3 ] };`;
	key += '|';
	for ( const checkpoint of checkpoints ) {
		key += `${ checkpoint.gx },${ checkpoint.gz },${ checkpoint.orient };`;
	}
	return key;
}

export function clearTrackNavigationCache() {
	navigationCache.clear();
}

/**
 * @param {{
 *   id?: string,
 *   layout?: 'circuit' | 'point-to-point',
 *   cells: Array<[number,number,string,number]>,
 *   checkpoints?: Array<{gx:number,gz:number,orient:number}>,
 * }} track
 * @param {{ spacing?: number, useCache?: boolean }} [options]
 */
export function buildTrackNavigation( track, options = {} ) {
	const id = track.id || 'track';
	const layout = normalizeTrackLayout( track.layout );
	const cells = Array.isArray( track.cells ) ? track.cells : [];
	const checkpoints = Array.isArray( track.checkpoints ) ? track.checkpoints : [];
	const topology = validateTrackTopology( cells, checkpoints, { layout } );
	if ( ! topology.valid ) {
		const summary = topology.errors.map( ( error ) => error.message ).join( ' ' );
		throw new TrackNavigationError( summary || 'Track topology is invalid.', topology.errors );
	}
	const spacing = Number.isFinite( options.spacing ) ? Number( options.spacing ) : 0.75;
	const cacheKey = inputCacheKey( id, layout, cells, checkpoints, spacing );
	if ( options.useCache !== false && navigationCache.has( cacheKey ) ) {
		return navigationCache.get( cacheKey );
	}

	const sampled = sampleTrackPath( topology.path, { spacing, closed: topology.closed } );
	calculateTrackCurvature( sampled.points, sampled.spacing, { closed: topology.closed } );
	buildTrackSpeedProfile( sampled.points, sampled.spacing, {
		closed: topology.closed,
		endSpeed: topology.closed ? undefined : 0,
	} );
	const hash = calculateTrackHash( cells, checkpoints, sampled.points, {
		layout,
		closed: topology.closed,
	} );
	const model = new TrackNavigationModel( {
		id,
		layout,
		closed: topology.closed,
		hash,
		points: sampled.points,
		length: sampled.length,
		spacing: sampled.spacing,
		cells,
		checkpoints,
		start: topology.start,
		finish: topology.finish,
	} );
	if ( options.useCache !== false ) navigationCache.set( cacheKey, model );
	return model;
}
