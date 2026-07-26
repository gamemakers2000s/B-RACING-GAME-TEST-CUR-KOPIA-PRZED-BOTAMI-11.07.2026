import { CELL_RAW, GRID_SCALE, ORIENT_DEG } from '../Track.js';
import { resolveCheckpointOrients } from './resolveCheckpointOrients.js';

export const TRACK_GATE_CELL_SIZE = CELL_RAW * GRID_SCALE;
export const TRACK_GATE_HALF_WIDTH = TRACK_GATE_CELL_SIZE * 0.5;

/**
 * Build the shared world-space geometry for one checkpoint gate.
 *
 * @param {{ gx: number, gz: number, orient: number }} checkpoint
 */
export function createTrackGateGeometry( checkpoint ) {
	const angle = ( ( ORIENT_DEG[ checkpoint.orient ] ?? 0 ) * Math.PI ) / 180;
	const forward = {
		x: Math.sin( angle ),
		y: 0,
		z: Math.cos( angle ),
	};
	return {
		gx: checkpoint.gx,
		gz: checkpoint.gz,
		orient: checkpoint.orient,
		center: {
			x: ( checkpoint.gx + 0.5 ) * TRACK_GATE_CELL_SIZE,
			y: 0,
			z: ( checkpoint.gz + 0.5 ) * TRACK_GATE_CELL_SIZE,
		},
		forward,
		right: {
			x: forward.z,
			y: 0,
			z: - forward.x,
		},
		halfWidth: TRACK_GATE_HALF_WIDTH,
	};
}

/**
 * Resolve circuit checkpoint directions exactly like lap timing, then return
 * geometry that can also be consumed by presentation layers such as minimaps.
 *
 * @param {Array<[number, number, string, number]>} cells
 * @param {Array<{ gx: number, gz: number, orient: number }>} checkpoints
 * @param {{ closed?: boolean }} [options]
 */
export function buildTrackGateGeometries( cells, checkpoints, options = {} ) {
	const list = Array.isArray( checkpoints ) ? checkpoints : [];
	const resolved = options.closed === false ? list : resolveCheckpointOrients( cells, list );
	return resolved.map( createTrackGateGeometry );
}
