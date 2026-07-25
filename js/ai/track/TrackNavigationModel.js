import { TrackSpatialIndex } from './TrackSpatialIndex.js';

function wrapDistance( value, length ) {
	let wrapped = value % length;
	if ( wrapped < 0 ) wrapped += length;
	return wrapped;
}

function freezeVector( value ) {
	return Object.freeze( { x: value.x, y: value.y, z: value.z } );
}

function interpolateVector( a, b, t, normalize = false ) {
	let x = a.x + ( b.x - a.x ) * t;
	let y = a.y + ( b.y - a.y ) * t;
	let z = a.z + ( b.z - a.z ) * t;
	if ( normalize ) {
		const length = Math.hypot( x, y, z );
		if ( length > 1e-9 ) {
			x /= length;
			y /= length;
			z /= length;
		}
	}
	return { x, y, z };
}

export class TrackNavigationModel {

	/**
	 * @param {{
	 *   id: string,
	 *   layout: 'circuit' | 'point-to-point',
	 *   closed: boolean,
	 *   hash: string,
	 *   points: Array<any>,
	 *   length: number,
	 *   spacing: number,
	 *   cells: Array<[number,number,string,number]>,
	 *   checkpoints: Array<{gx:number,gz:number,orient:number}>,
	 *   start?: {gx:number,gz:number,orient:number} | null,
	 *   finish?: {gx:number,gz:number,orient:number} | null,
	 * }} value
	 */
	constructor( value ) {
		this.id = value.id;
		this.hash = value.hash;
		this.length = value.length;
		this.spacing = value.spacing;
		this.layout = value.layout;
		this.closed = value.closed;
		this.start = value.start ? Object.freeze( { ...value.start } ) : null;
		this.finish = value.finish ? Object.freeze( { ...value.finish } ) : null;
		this.cells = Object.freeze( value.cells.map( ( cell ) => Object.freeze( [ ...cell ] ) ) );
		this.checkpoints = Object.freeze( value.checkpoints.map( ( cp ) => Object.freeze( { ...cp } ) ) );
		this.points = Object.freeze( value.points.map( ( point ) => Object.freeze( {
			...point,
			position: freezeVector( point.position ),
			tangent: freezeVector( point.tangent ),
			surfaceNormal: freezeVector( point.surfaceNormal ),
			lateral: freezeVector( point.lateral ),
		} ) ) );
		this.spatialIndex = new TrackSpatialIndex( this.points );
		Object.freeze( this.cells );
		Object.freeze( this.checkpoints );
	}

	/**
	 * @param {{x:number,y?:number,z:number}} position
	 * @param {number | null | undefined} cursor
	 * @param {{ fullSearch?: boolean, window?: number }} [options]
	 */
	project( position, cursor, options = {} ) {
		const nearest = this.spatialIndex.findNearest( position, cursor, options );
		if ( ! nearest ) return null;
		const point = this.points[ nearest.index ];
		const dx = position.x - point.position.x;
		const dy = ( position.y ?? point.position.y ) - point.position.y;
		const dz = position.z - point.position.z;
		const lateralError = dx * point.lateral.x + dy * point.lateral.y + dz * point.lateral.z;
		const verticalError = dx * point.surfaceNormal.x + dy * point.surfaceNormal.y + dz * point.surfaceNormal.z;
		return {
			index: nearest.index,
			s: point.s,
			progress: point.s / this.length,
			distance: Math.sqrt( nearest.distanceSquared ),
			lateralError,
			verticalError,
			point,
		};
	}

	/**
	 * @param {number} s
	 * @param {number} [lateralOffset]
	 * @param {{ extrapolate?: boolean }} [options]
	 */
	sampleAtS( s, lateralOffset = 0, options = {} ) {
		const requested = Number.isFinite( s ) ? s : 0;
		const distance = this.closed
			? wrapDistance( requested, this.length )
			: Math.max( 0, Math.min( this.length, requested ) );
		const exact = distance / this.spacing;
		const index = this.closed
			? Math.floor( exact ) % this.points.length
			: Math.min( this.points.length - 1, Math.floor( exact ) );
		const nextIndex = this.closed
			? ( index + 1 ) % this.points.length
			: Math.min( this.points.length - 1, index + 1 );
		const t = exact - Math.floor( exact );
		const a = this.points[ index ];
		const b = this.points[ nextIndex ];
		const position = interpolateVector( a.position, b.position, t );
		const tangent = interpolateVector( a.tangent, b.tangent, t, true );
		const surfaceNormal = interpolateVector( a.surfaceNormal, b.surfaceNormal, t, true );
		const lateral = interpolateVector( a.lateral, b.lateral, t, true );
		if ( ! this.closed && options.extrapolate && requested !== distance ) {
			const delta = requested - distance;
			position.x += tangent.x * delta;
			position.y += tangent.y * delta;
			position.z += tangent.z * delta;
		}
		position.x += lateral.x * lateralOffset;
		position.y += lateral.y * lateralOffset;
		position.z += lateral.z * lateralOffset;
		return {
			index,
			s: distance,
			position,
			tangent,
			surfaceNormal,
			lateral,
			leftWidth: a.leftWidth + ( b.leftWidth - a.leftWidth ) * t,
			rightWidth: a.rightWidth + ( b.rightWidth - a.rightWidth ) * t,
			curvature: a.curvature + ( b.curvature - a.curvature ) * t,
			baseSpeedLimit: a.baseSpeedLimit + ( b.baseSpeedLimit - a.baseSpeedLimit ) * t,
		};
	}

	toDebugJSON() {
		return {
			id: this.id,
			hash: this.hash,
			layout: this.layout,
			closed: this.closed,
			start: this.start,
			finish: this.finish,
			length: this.length,
			spacing: this.spacing,
			pointCount: this.points.length,
			points: this.points.map( ( point ) => ( {
				index: point.index,
				s: point.s,
				position: [ point.position.x, point.position.y, point.position.z ],
				tangent: [ point.tangent.x, point.tangent.y, point.tangent.z ],
				leftWidth: point.leftWidth,
				rightWidth: point.rightWidth,
				curvature: point.curvature,
				baseSpeedLimit: point.baseSpeedLimit,
			} ) ),
		};
	}

}
