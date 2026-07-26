/**
 * Schematic top-down track thumbnail drawn from real map cells and the
 * validator's ordered path. Canvas 2D, DPR aware, no image assets needed.
 */

const ROAD_FILL = '#26363b';
const ROAD_EDGE = 'rgba(126, 224, 129, 0.22)';
const CENTERLINE = 'rgba(240, 255, 248, 0.96)';
const START_ACCENT = '#ffc531';
const CP_DOT = '#9bdc3c';

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{
 *   cells: [number, number, string, number][],
 *   path?: [number, number, string, number][],
 *   checkpoints?: { gx: number, gz: number, orient: number }[],
 *   layout?: 'circuit' | 'point-to-point',
 * }} meta
 */
export function renderTrackThumbnail( canvas, meta ) {
	const cells = Array.isArray( meta?.cells ) ? meta.cells : [];
	const ctx = canvas.getContext( '2d' );
	if ( ! ctx ) return;

	const cssWidth = canvas.clientWidth || 160;
	const cssHeight = canvas.clientHeight || 90;
	const dpr = Math.min( 2, window.devicePixelRatio || 1 );
	canvas.width = Math.max( 1, Math.round( cssWidth * dpr ) );
	canvas.height = Math.max( 1, Math.round( cssHeight * dpr ) );
	ctx.setTransform( dpr, 0, 0, dpr, 0, 0 );
	ctx.clearRect( 0, 0, cssWidth, cssHeight );
	const background = ctx.createLinearGradient( 0, 0, cssWidth, cssHeight );
	background.addColorStop( 0, '#10292b' );
	background.addColorStop( 1, '#08161c' );
	ctx.fillStyle = background;
	ctx.fillRect( 0, 0, cssWidth, cssHeight );
	ctx.strokeStyle = 'rgba(112, 201, 155, 0.10)';
	ctx.lineWidth = 1;
	const gridStep = Math.max( 12, Math.round( Math.min( cssWidth, cssHeight ) / 7 ) );
	for ( let x = 0.5; x < cssWidth; x += gridStep ) {
		ctx.beginPath();
		ctx.moveTo( x, 0 );
		ctx.lineTo( x, cssHeight );
		ctx.stroke();
	}
	for ( let y = 0.5; y < cssHeight; y += gridStep ) {
		ctx.beginPath();
		ctx.moveTo( 0, y );
		ctx.lineTo( cssWidth, y );
		ctx.stroke();
	}
	if ( cells.length === 0 ) return;

	let minX = Infinity;
	let minZ = Infinity;
	let maxX = - Infinity;
	let maxZ = - Infinity;
	for ( const cell of cells ) {
		minX = Math.min( minX, cell[ 0 ] );
		minZ = Math.min( minZ, cell[ 1 ] );
		maxX = Math.max( maxX, cell[ 0 ] );
		maxZ = Math.max( maxZ, cell[ 1 ] );
	}
	const gridW = maxX - minX + 1;
	const gridH = maxZ - minZ + 1;
	const pad = 8;
	const scale = Math.min(
		( cssWidth - pad * 2 ) / gridW,
		( cssHeight - pad * 2 ) / gridH,
	);
	const offsetX = ( cssWidth - gridW * scale ) / 2;
	const offsetZ = ( cssHeight - gridH * scale ) / 2;
	const toX = ( gx ) => offsetX + ( gx - minX ) * scale;
	const toY = ( gz ) => offsetZ + ( gz - minZ ) * scale;

	// Road tiles.
	const inset = Math.max( 1, scale * 0.06 );
	for ( const cell of cells ) {
		const x = toX( cell[ 0 ] ) + inset;
		const y = toY( cell[ 1 ] ) + inset;
		const size = scale - inset * 2;
		ctx.fillStyle = ROAD_FILL;
		ctx.strokeStyle = ROAD_EDGE;
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.roundRect( x, y, size, size, Math.max( 2, scale * 0.18 ) );
		ctx.fill();
		ctx.stroke();
	}

	// Centerline along the ordered path.
	const path = Array.isArray( meta?.path ) && meta.path.length > 0 ? meta.path : cells;
	ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
	ctx.lineWidth = Math.max( 4, scale * 0.26 );
	ctx.lineJoin = 'round';
	ctx.lineCap = 'round';
	ctx.beginPath();
	path.forEach( ( cell, index ) => {
		const cx = toX( cell[ 0 ] ) + scale / 2;
		const cy = toY( cell[ 1 ] ) + scale / 2;
		if ( index === 0 ) ctx.moveTo( cx, cy );
		else ctx.lineTo( cx, cy );
	} );
	if ( meta?.layout !== 'point-to-point' && path.length > 2 ) ctx.closePath();
	ctx.stroke();

	ctx.strokeStyle = CENTERLINE;
	ctx.lineWidth = Math.max( 2, scale * 0.14 );
	ctx.lineJoin = 'round';
	ctx.lineCap = 'round';
	ctx.beginPath();
	path.forEach( ( cell, index ) => {
		const cx = toX( cell[ 0 ] ) + scale / 2;
		const cy = toY( cell[ 1 ] ) + scale / 2;
		if ( index === 0 ) ctx.moveTo( cx, cy );
		else ctx.lineTo( cx, cy );
	} );
	if ( meta?.layout !== 'point-to-point' && path.length > 2 ) ctx.closePath();
	ctx.stroke();

	// Checkpoints.
	ctx.fillStyle = CP_DOT;
	for ( const cp of meta?.checkpoints ?? [] ) {
		const x = toX( cp.gx ) + scale / 2;
		const y = toY( cp.gz ) + scale / 2;
		ctx.strokeStyle = '#081416';
		ctx.lineWidth = Math.max( 1.5, scale * 0.05 );
		ctx.beginPath();
		ctx.arc( x, y, Math.max( 3, scale * 0.11 ), 0, Math.PI * 2 );
		ctx.fill();
		ctx.stroke();
	}

	// Start / finish marker on the finish cell (first path cell from the validator).
	const finish = path[ 0 ];
	if ( finish ) {
		const cx = toX( finish[ 0 ] ) + scale / 2;
		const cy = toY( finish[ 1 ] ) + scale / 2;
		ctx.fillStyle = START_ACCENT;
		ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
		ctx.lineWidth = 1.5;
		ctx.beginPath();
		ctx.arc( cx, cy, Math.max( 3, scale * 0.16 ), 0, Math.PI * 2 );
		ctx.fill();
		ctx.stroke();
	}
}
