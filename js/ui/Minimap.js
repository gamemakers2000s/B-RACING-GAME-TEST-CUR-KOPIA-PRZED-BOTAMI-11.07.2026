import { buildTrackGateGeometries } from '../maps/TrackGateGeometry.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEWBOX_WIDTH = 160;
const VIEWBOX_HEIGHT = 104;
const VIEWBOX_PADDING = 12;
const MARKER_MARGIN = 9;
const CHECKPOINT_DISPLAY_SCALE = 0.55;
const ROUTE_DEVIATION_ALLOWANCE = 5.5;
const MARKER_SMOOTHING_FACTOR = 0.42;
const MARKER_TELEPORT_THRESHOLD = 32;

function finitePosition( point ) {
	const position = point?.position ?? point;
	return Number.isFinite( position?.x ) && Number.isFinite( position?.z )
		? { x: Number( position.x ), z: Number( position.z ) }
		: null;
}

/**
 * @param {ReadonlyArray<{ position?: { x: number, z: number }, x?: number, z?: number }>} points
 * @param {{ width?: number, height?: number, padding?: number }} [options]
 */
export function createMinimapProjection( points, options = {} ) {
	const positions = ( Array.isArray( points ) ? points : [] )
		.map( finitePosition )
		.filter( Boolean );
	if ( positions.length === 0 ) return null;

	const width = Number.isFinite( options.width ) ? Math.max( 1, Number( options.width ) ) : VIEWBOX_WIDTH;
	const height = Number.isFinite( options.height ) ? Math.max( 1, Number( options.height ) ) : VIEWBOX_HEIGHT;
	const requestedPadding = Number.isFinite( options.padding )
		? Math.max( 0, Number( options.padding ) )
		: VIEWBOX_PADDING;
	const padding = Math.min( requestedPadding, width * 0.45, height * 0.45 );

	let minX = Infinity;
	let maxX = - Infinity;
	let minZ = Infinity;
	let maxZ = - Infinity;
	for ( const position of positions ) {
		minX = Math.min( minX, position.x );
		maxX = Math.max( maxX, position.x );
		minZ = Math.min( minZ, position.z );
		maxZ = Math.max( maxZ, position.z );
	}

	const centerX = ( minX + maxX ) * 0.5;
	const centerZ = ( minZ + maxZ ) * 0.5;
	const spanX = Math.max( 1, maxX - minX );
	const spanZ = Math.max( 1, maxZ - minZ );
	const scale = Math.min(
		Math.max( 1, width - padding * 2 ) / spanX,
		Math.max( 1, height - padding * 2 ) / spanZ,
	);

	return { width, height, padding, centerX, centerZ, scale };
}

/**
 * @param {{ width: number, height: number, centerX: number, centerZ: number, scale: number }} projection
 * @param {{ x: number, z: number }} position
 */
export function projectMinimapPoint( projection, position ) {
	return {
		x: projection.width * 0.5 + ( position.x - projection.centerX ) * projection.scale,
		y: projection.height * 0.5 + ( position.z - projection.centerZ ) * projection.scale,
	};
}

/**
 * Keep presentation markers on the visible racing line. This only changes the
 * minimap position; the vehicle's real world pose remains untouched.
 *
 * @param {{ x: number, y: number }} point
 * @param {ReadonlyArray<{ x: number, y: number }>} routePoints
 * @param {boolean} [closed]
 */
export function snapMinimapPointToRoute( point, routePoints, closed = false ) {
	const out = { x: 0, y: 0 };
	snapMinimapPointToRouteInto( point, routePoints, closed, out );
	return out;
}

/**
 * Write the nearest route-projection into `out` (avoids per-call object alloc).
 *
 * @param {{ x: number, y: number }} point
 * @param {ReadonlyArray<{ x: number, y: number }>} routePoints
 * @param {boolean} closed
 * @param {{ x: number, y: number }} out
 */
export function snapMinimapPointToRouteInto( point, routePoints, closed, out ) {
	if ( ! Array.isArray( routePoints ) || routePoints.length === 0 ) {
		out.x = point.x;
		out.y = point.y;
		return out;
	}
	if ( routePoints.length === 1 ) {
		out.x = routePoints[ 0 ].x;
		out.y = routePoints[ 0 ].y;
		return out;
	}

	let nearestX = routePoints[ 0 ].x;
	let nearestY = routePoints[ 0 ].y;
	let nearestDistanceSq = Infinity;
	const segmentCount = closed ? routePoints.length : routePoints.length - 1;

	for ( let index = 0; index < segmentCount; index ++ ) {
		const start = routePoints[ index ];
		const end = routePoints[ ( index + 1 ) % routePoints.length ];
		const dx = end.x - start.x;
		const dy = end.y - start.y;
		const lengthSq = dx * dx + dy * dy;
		const t = lengthSq > 0
			? Math.max( 0, Math.min( 1, (
				( point.x - start.x ) * dx + ( point.y - start.y ) * dy
			) / lengthSq ) )
			: 0;
		const x = start.x + dx * t;
		const y = start.y + dy * t;
		const distanceSq = ( point.x - x ) ** 2 + ( point.y - y ) ** 2;
		if ( distanceSq >= nearestDistanceSq ) continue;
		nearestDistanceSq = distanceSq;
		nearestX = x;
		nearestY = y;
	}

	out.x = nearestX;
	out.y = nearestY;
	return out;
}

/**
 * Allow the marker to follow the vehicle naturally near the racing line, while
 * keeping larger deviations visually contained around the route.
 *
 * @param {{ x: number, y: number }} point
 * @param {ReadonlyArray<{ x: number, y: number }>} routePoints
 * @param {boolean} [closed]
 * @param {number} [allowance]
 */
export function constrainMinimapPointToRoute(
	point,
	routePoints,
	closed = false,
	allowance = ROUTE_DEVIATION_ALLOWANCE,
) {
	const out = { x: 0, y: 0 };
	constrainMinimapPointToRouteInto( point, routePoints, closed, allowance, out );
	return out;
}

/**
 * @param {{ x: number, y: number }} point
 * @param {ReadonlyArray<{ x: number, y: number }>} routePoints
 * @param {boolean} closed
 * @param {number} allowance
 * @param {{ x: number, y: number }} out
 */
export function constrainMinimapPointToRouteInto(
	point,
	routePoints,
	closed,
	allowance,
	out,
) {
	snapMinimapPointToRouteInto( point, routePoints, closed, out );
	const dx = point.x - out.x;
	const dy = point.y - out.y;
	const distance = Math.hypot( dx, dy );
	const maxDeviation = Number.isFinite( allowance ) ? Math.max( 0, allowance ) : 0;
	if ( distance === 0 || distance <= maxDeviation ) {
		out.x = point.x;
		out.y = point.y;
		return out;
	}
	const scale = maxDeviation / distance;
	out.x = out.x + dx * scale;
	out.y = out.y + dy * scale;
	return out;
}

/**
 * Ease ordinary movement without animating a reset or teleport across the map.
 *
 * @param {{ x: number, y: number } | undefined} previous
 * @param {{ x: number, y: number }} target
 * @param {number} [factor]
 * @param {number} [teleportThreshold]
 */
export function smoothMinimapPoint(
	previous,
	target,
	factor = MARKER_SMOOTHING_FACTOR,
	teleportThreshold = MARKER_TELEPORT_THRESHOLD,
) {
	const out = { x: 0, y: 0 };
	smoothMinimapPointInto( previous, target, factor, teleportThreshold, out );
	return out;
}

/**
 * @param {{ x: number, y: number } | undefined} previous
 * @param {{ x: number, y: number }} target
 * @param {number} factor
 * @param {number} teleportThreshold
 * @param {{ x: number, y: number }} out
 */
export function smoothMinimapPointInto(
	previous,
	target,
	factor,
	teleportThreshold,
	out,
) {
	if ( ! previous ) {
		out.x = target.x;
		out.y = target.y;
		return out;
	}
	const distance = Math.hypot( target.x - previous.x, target.y - previous.y );
	const threshold = Number.isFinite( teleportThreshold ) ? Math.max( 0, teleportThreshold ) : 0;
	if ( distance > threshold ) {
		out.x = target.x;
		out.y = target.y;
		return out;
	}
	const alpha = Number.isFinite( factor ) ? Math.max( 0, Math.min( 1, factor ) ) : 1;
	out.x = previous.x + ( target.x - previous.x ) * alpha;
	out.y = previous.y + ( target.y - previous.y ) * alpha;
	return out;
}

/**
 * Convert world yaw (0 = +Z) to the fixed north-up SVG orientation.
 *
 * @param {number} heading
 */
export function minimapHeadingDegrees( heading ) {
	const degrees = 180 - ( Number.isFinite( heading ) ? heading : 0 ) * 180 / Math.PI;
	return ( ( degrees % 360 ) + 360 ) % 360;
}

/**
 * @param {{ x: number, y: number }} point
 * @param {{ width: number, height: number }} projection
 * @param {{ x: number, y: number }} out
 */
function clampMarkerPointInto( point, projection, out ) {
	out.x = Math.max( MARKER_MARGIN, Math.min( projection.width - MARKER_MARGIN, point.x ) );
	out.y = Math.max( MARKER_MARGIN, Math.min( projection.height - MARKER_MARGIN, point.y ) );
	return out;
}

function formatCoordinate( value ) {
	return Number( value.toFixed( 2 ) );
}

/**
 * Stable SVG attribute payload for dirty-checking marker writes.
 *
 * @param {boolean} isBot
 * @param {number} x
 * @param {number} y
 * @param {number} [heading]
 */
export function formatMinimapMarkerAttrs( isBot, x, y, heading = 0 ) {
	const fx = formatCoordinate( x );
	const fy = formatCoordinate( y );
	if ( isBot ) return `c:${fx},${fy}`;
	return `t:${fx},${fy},${formatCoordinate( minimapHeadingDegrees( heading ) )}`;
}

function legendItem( className, label ) {
	return (
		'<li class="minimap-legend__item">' +
			`<span class="minimap-legend__marker ${ className }" aria-hidden="true"></span>` +
			`<span>${ label }</span>` +
		'</li>'
	);
}

/**
 * Fixed, full-track HUD minimap. It is presentation-only and receives a small
 * vehicle snapshot from GameApp instead of reading gameplay state directly.
 */
export class Minimap {

	/**
	 * @param {{
	 *   trackNavigation: import('../ai/track/TrackNavigationModel.js').TrackNavigationModel | null,
	 *   onLegendOpen?: () => void,
	 *   onLegendClose?: () => void,
	 *   document?: Document,
	 * }} options
	 */
	constructor( options ) {
		this.trackNavigation = options.trackNavigation;
		this._document = options.document ?? document;
		this._onLegendOpen = options.onLegendOpen ?? null;
		this._onLegendClose = options.onLegendClose ?? null;
		this._markers = new Map();
		this._markerPositions = new Map();
		/** @type {Map<number, string>} */
		this._markerAttrKeys = new Map();
		this._scratchProject = { x: 0, y: 0 };
		this._scratchTarget = { x: 0, y: 0 };
		this._scratchPoint = { x: 0, y: 0 };
		this._projection = createMinimapProjection( this.trackNavigation?.points ?? [] );
		this._routePoints = this._projection && this.trackNavigation
			? this.trackNavigation.points.map(
				( point ) => projectMinimapPoint( this._projection, point.position ),
			)
			: [];
		this._checkpointGates = this.trackNavigation
			? buildTrackGateGeometries(
				this.trackNavigation.cells.map( ( cell ) => /** @type {[number, number, string, number]} */ ( [
					Number( cell[ 0 ] ),
					Number( cell[ 1 ] ),
					String( cell[ 2 ] ),
					Number( cell[ 3 ] ),
				] ) ),
				this.trackNavigation.checkpoints.map( ( checkpoint ) => ( { ...checkpoint } ) ),
				{ closed: this.trackNavigation.closed },
			)
			: [];
		/** @type {HTMLButtonElement | null} */
		this.root = null;
		/** @type {SVGSVGElement | null} */
		this.svg = null;
		/** @type {SVGGElement | null} */
		this._vehiclesGroup = null;
		/** @type {HTMLElement | null} */
		this._legend = null;
		/** @type {HTMLButtonElement | null} */
		this._legendClose = null;
		this._createDom();
	}

	_createDom() {
		this._document.getElementById( 'minimap' )?.remove();
		this._document.getElementById( 'minimap-legend' )?.remove();

		const button = this._document.createElement( 'button' );
		button.type = 'button';
		button.id = 'minimap';
		button.className = 'minimap ui-panel';
		button.dataset.testid = 'minimap';
		button.setAttribute( 'aria-label', 'Open minimap legend' );
		button.setAttribute( 'aria-haspopup', 'dialog' );
		button.setAttribute( 'aria-controls', 'minimap-legend' );
		button.setAttribute( 'aria-expanded', 'false' );
		button.hidden = ! this._projection;

		const svg = this._document.createElementNS( SVG_NS, 'svg' );
		svg.setAttribute( 'class', 'minimap__svg' );
		svg.setAttribute( 'viewBox', `0 0 ${ VIEWBOX_WIDTH } ${ VIEWBOX_HEIGHT }` );
		svg.setAttribute( 'preserveAspectRatio', 'xMidYMid meet' );
		svg.setAttribute( 'aria-hidden', 'true' );
		svg.setAttribute( 'focusable', 'false' );

		if ( this._projection && this.trackNavigation ) {
			this._renderStaticTrack( svg );
		}

		const vehicles = this._document.createElementNS( SVG_NS, 'g' );
		vehicles.setAttribute( 'class', 'minimap__vehicles' );
		vehicles.dataset.testid = 'minimap-vehicles';
		svg.appendChild( vehicles );
		button.appendChild( svg );
		button.addEventListener( 'click', () => this.openLegend() );
		this._document.body.appendChild( button );

		this.root = button;
		this.svg = svg;
		this._vehiclesGroup = vehicles;
		this._createLegend();
	}

	/**
	 * @param {SVGSVGElement} svg
	 */
	_renderStaticTrack( svg ) {
		if ( ! this._projection || ! this.trackNavigation ) return;
		const pathData = this._routePoints.map( ( point, index ) => (
			`${ index === 0 ? 'M' : 'L' } ${ formatCoordinate( point.x ) } ${ formatCoordinate( point.y ) }`
		) ).join( ' ' ) + ( this.trackNavigation.closed ? ' Z' : '' );

		const shadow = this._document.createElementNS( SVG_NS, 'path' );
		shadow.setAttribute( 'class', 'minimap__route-shadow' );
		shadow.setAttribute( 'd', pathData );
		shadow.dataset.testid = 'minimap-route-shadow';

		const route = this._document.createElementNS( SVG_NS, 'path' );
		route.setAttribute( 'class', 'minimap__route' );
		route.setAttribute( 'd', pathData );
		route.dataset.testid = 'minimap-route';
		svg.append( shadow, route );

		for ( const gate of this._checkpointGates ) {
			const halfWidth = gate.halfWidth * CHECKPOINT_DISPLAY_SCALE;
			const start = projectMinimapPoint( this._projection, {
				x: gate.center.x - gate.right.x * halfWidth,
				z: gate.center.z - gate.right.z * halfWidth,
			} );
			const end = projectMinimapPoint( this._projection, {
				x: gate.center.x + gate.right.x * halfWidth,
				z: gate.center.z + gate.right.z * halfWidth,
			} );
			const line = this._document.createElementNS( SVG_NS, 'line' );
			line.setAttribute( 'class', 'minimap__checkpoint' );
			line.setAttribute( 'x1', String( formatCoordinate( start.x ) ) );
			line.setAttribute( 'y1', String( formatCoordinate( start.y ) ) );
			line.setAttribute( 'x2', String( formatCoordinate( end.x ) ) );
			line.setAttribute( 'y2', String( formatCoordinate( end.y ) ) );
			line.dataset.testid = 'minimap-checkpoint';
			svg.appendChild( line );
		}

		const startPosition = this.trackNavigation.points[ 0 ]?.position;
		const finishPosition = this.trackNavigation.points.at( - 1 )?.position;
		if ( startPosition ) {
			const start = projectMinimapPoint( this._projection, startPosition );
			const marker = this._document.createElementNS( SVG_NS, 'circle' );
			marker.setAttribute(
				'class',
				this.trackNavigation.closed ? 'minimap__start minimap__start--combined' : 'minimap__start',
			);
			marker.setAttribute( 'cx', String( formatCoordinate( start.x ) ) );
			marker.setAttribute( 'cy', String( formatCoordinate( start.y ) ) );
			marker.setAttribute( 'r', '4.1' );
			marker.dataset.testid = 'minimap-start';
			svg.appendChild( marker );
		}
		if ( ! this.trackNavigation.closed && finishPosition ) {
			const finish = projectMinimapPoint( this._projection, finishPosition );
			const marker = this._document.createElementNS( SVG_NS, 'circle' );
			marker.setAttribute( 'class', 'minimap__finish' );
			marker.setAttribute( 'cx', String( formatCoordinate( finish.x ) ) );
			marker.setAttribute( 'cy', String( formatCoordinate( finish.y ) ) );
			marker.setAttribute( 'r', '4.1' );
			marker.dataset.testid = 'minimap-finish';
			svg.appendChild( marker );
		}
	}

	_createLegend() {
		const circuit = this.trackNavigation?.closed !== false;
		const overlay = this._document.createElement( 'div' );
		overlay.id = 'minimap-legend';
		overlay.className = 'minimap-legend';
		overlay.dataset.testid = 'minimap-legend';
		overlay.hidden = true;
		overlay.innerHTML =
			'<button type="button" class="minimap-legend__backdrop" data-minimap-legend-close tabindex="-1" aria-label="Close minimap legend"></button>' +
			'<section class="minimap-legend__panel ui-panel" role="dialog" aria-modal="true" aria-labelledby="minimap-legend-title">' +
				'<header class="minimap-legend__header">' +
					'<div>' +
						'<span class="minimap-legend__eyebrow">Minimap</span>' +
						'<h2 id="minimap-legend-title">Track markers</h2>' +
					'</div>' +
					'<button type="button" class="minimap-legend__close" data-minimap-legend-close data-testid="minimap-legend-close" aria-label="Close minimap legend">×</button>' +
				'</header>' +
				'<ul class="minimap-legend__list">' +
					legendItem( 'is-player', 'Player' ) +
					legendItem( 'is-bot', 'Bots' ) +
					( circuit
						? legendItem( 'is-start-finish', 'Start / Finish' )
						: legendItem( 'is-start', 'Start' ) + legendItem( 'is-finish', 'Finish' ) ) +
					( this._checkpointGates.length > 0
						? legendItem( 'is-checkpoint', 'Checkpoints' )
						: '' ) +
				'</ul>' +
			'</section>';

		overlay.addEventListener( 'click', ( event ) => {
			if ( /** @type {HTMLElement} */ ( event.target ).closest( '[data-minimap-legend-close]' ) ) {
				this.closeLegend();
			}
		} );
		overlay.addEventListener( 'keydown', ( event ) => {
			if ( event.key === 'Escape' ) {
				event.preventDefault();
				event.stopPropagation();
				this.closeLegend();
			} else if ( event.key === 'Tab' ) {
				event.preventDefault();
				this._legendClose?.focus();
			}
		} );
		this._document.body.appendChild( overlay );
		this._legend = overlay;
		this._legendClose = /** @type {HTMLButtonElement | null} */ (
			overlay.querySelector( '[data-testid="minimap-legend-close"]' )
		);
	}

	/**
	 * @param {{
	 *   vehicles: Array<{ id: number, isBot: boolean, x: number, z: number, heading: number }>,
	 * }} state
	 */
	update( state ) {
		if ( ! this._projection || ! this._vehiclesGroup ) return;
		const vehicles = Array.isArray( state?.vehicles ) ? state.vehicles : [];
		const seen = new Set();
		const closed = this.trackNavigation?.closed ?? false;
		const projection = this._projection;

		for ( const vehicle of vehicles ) {
			if ( ! Number.isInteger( vehicle.id ) ) continue;
			seen.add( vehicle.id );
			let marker = this._markers.get( vehicle.id );
			if ( ! marker ) {
				marker = this._createVehicleMarker( vehicle );
				this._markers.set( vehicle.id, marker );
				this._vehiclesGroup.appendChild( marker );
			}

			this._scratchProject.x = projection.width * 0.5
				+ ( vehicle.x - projection.centerX ) * projection.scale;
			this._scratchProject.y = projection.height * 0.5
				+ ( vehicle.z - projection.centerZ ) * projection.scale;
			constrainMinimapPointToRouteInto(
				this._scratchProject,
				this._routePoints,
				closed,
				ROUTE_DEVIATION_ALLOWANCE,
				this._scratchTarget,
			);
			clampMarkerPointInto( this._scratchTarget, projection, this._scratchTarget );

			let point = this._markerPositions.get( vehicle.id );
			if ( ! point ) {
				point = { x: this._scratchTarget.x, y: this._scratchTarget.y };
				this._markerPositions.set( vehicle.id, point );
			} else {
				smoothMinimapPointInto(
					point,
					this._scratchTarget,
					MARKER_SMOOTHING_FACTOR,
					MARKER_TELEPORT_THRESHOLD,
					this._scratchPoint,
				);
				point.x = this._scratchPoint.x;
				point.y = this._scratchPoint.y;
			}

			const attrKey = formatMinimapMarkerAttrs(
				vehicle.isBot,
				point.x,
				point.y,
				vehicle.heading,
			);
			if ( this._markerAttrKeys.get( vehicle.id ) === attrKey ) continue;
			this._markerAttrKeys.set( vehicle.id, attrKey );

			if ( vehicle.isBot ) {
				marker.setAttribute( 'cx', String( formatCoordinate( point.x ) ) );
				marker.setAttribute( 'cy', String( formatCoordinate( point.y ) ) );
			} else {
				marker.setAttribute(
					'transform',
					`translate(${ formatCoordinate( point.x ) } ${ formatCoordinate( point.y ) }) ` +
					`rotate(${ formatCoordinate( minimapHeadingDegrees( vehicle.heading ) ) })`,
				);
			}
		}

		for ( const [ id, marker ] of this._markers ) {
			if ( seen.has( id ) ) continue;
			marker.remove();
			this._markers.delete( id );
			this._markerPositions.delete( id );
			this._markerAttrKeys.delete( id );
		}
	}

	/**
	 * @param {{ id: number, isBot: boolean }} vehicle
	 */
	_createVehicleMarker( vehicle ) {
		if ( vehicle.isBot ) {
			const circle = this._document.createElementNS( SVG_NS, 'circle' );
			circle.setAttribute( 'class', 'minimap__bot' );
			circle.setAttribute( 'r', '2.88' );
			circle.dataset.testid = `minimap-bot-${ vehicle.id }`;
			circle.dataset.vehicleId = String( vehicle.id );
			return circle;
		}

		const group = this._document.createElementNS( SVG_NS, 'g' );
		group.setAttribute( 'class', 'minimap__player' );
		group.dataset.testid = 'minimap-player';
		group.dataset.vehicleId = String( vehicle.id );
		const triangle = this._document.createElementNS( SVG_NS, 'path' );
		triangle.setAttribute( 'd', 'M 0 -7.44 L 5.76 5.52 L 0 3.36 L -5.76 5.52 Z' );
		group.appendChild( triangle );
		return group;
	}

	show() {
		if ( this.root && this._projection ) this.root.hidden = false;
	}

	hide() {
		if ( this.root ) this.root.hidden = true;
		this.dismissLegend();
	}

	isLegendOpen() {
		return Boolean( this._legend && ! this._legend.hidden );
	}

	openLegend() {
		if ( ! this._legend || this.isLegendOpen() || ! this._projection ) return;
		this._onLegendOpen?.();
		this._legend.hidden = false;
		this.root?.setAttribute( 'aria-expanded', 'true' );
		this._legendClose?.focus();
	}

	closeLegend() {
		if ( ! this._legend || ! this.isLegendOpen() ) return;
		this._legend.hidden = true;
		this.root?.setAttribute( 'aria-expanded', 'false' );
		this._onLegendClose?.();
		this.root?.focus();
	}

	/** Close without changing pause ownership or moving focus. */
	dismissLegend() {
		if ( ! this._legend || ! this.isLegendOpen() ) return;
		this._legend.hidden = true;
		this.root?.setAttribute( 'aria-expanded', 'false' );
	}

	destroy() {
		this.root?.remove();
		this._legend?.remove();
		this._markers.clear();
		this._markerPositions.clear();
		this._markerAttrKeys.clear();
		this.root = null;
		this.svg = null;
		this._vehiclesGroup = null;
		this._legend = null;
		this._legendClose = null;
		this._routePoints = [];
		this._onLegendOpen = null;
		this._onLegendClose = null;
		this._document = null;
		this.trackNavigation = null;
	}
}
