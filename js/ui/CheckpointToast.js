/**
 * Δ at a checkpoint vs a cumulative reference array (PB or race-best).
 * @param {number} cumulative
 * @param {number[] | null | undefined} reference
 * @param {number} index
 * @returns {number | null}
 */
export function checkpointDelta( cumulative, reference, index ) {
	if ( ! Number.isFinite( cumulative ) || ! Array.isArray( reference ) ) return null;
	const refCum = reference[ index ];
	if ( ! Number.isFinite( refCum ) ) return null;
	return cumulative - refCum;
}

/**
 * Format a signed delta for split HUD (+0.12 / -0.18).
 * @param {number | null | undefined} delta
 * @returns {string}
 */
export function formatDelta( delta ) {
	if ( ! Number.isFinite( delta ) ) return '—';
	const sign = delta > 0 ? '+' : '';
	return `${ sign }${ delta.toFixed( 3 ) }`;
}

/**
 * @param {number | null | undefined} delta
 * @returns {'better' | 'worse' | 'neutral'}
 */
export function deltaTone( delta ) {
	if ( ! Number.isFinite( delta ) ) return 'neutral';
	if ( delta < - 0.0005 ) return 'better';
	if ( delta > 0.0005 ) return 'worse';
	return 'neutral';
}

/**
 * Δ vs previous personal best (null when no prior PB).
 * @param {number} lapTime
 * @param {number | null | undefined} previousBest
 * @returns {number | null}
 */
export function lapDeltaBest( lapTime, previousBest ) {
	if ( ! Number.isFinite( lapTime ) || ! Number.isFinite( previousBest ) ) return null;
	return lapTime - /** @type {number} */ ( previousBest );
}

/**
 * Δ vs ghost lap time (last cumulative split, or null).
 * @param {number} lapTime
 * @param {number[] | null | undefined} ghostSplits
 * @returns {number | null}
 */
export function lapDeltaGhost( lapTime, ghostSplits ) {
	if ( ! Number.isFinite( lapTime ) || ! Array.isArray( ghostSplits ) || ! ghostSplits.length ) {
		return null;
	}
	const ghostLap = ghostSplits[ ghostSplits.length - 1 ];
	if ( ! Number.isFinite( ghostLap ) ) return null;
	return lapTime - ghostLap;
}

const TOAST_ID = 'split-toast';

/**
 * @param {{
 *   kind?: 'checkpoint' | 'lap',
 *   title?: string,
 *   time: number,
 *   deltaBest?: number | null,
 *   docked?: boolean,
 * }} info
 */
export function showSplitToast( info ) {
	if ( typeof document === 'undefined' ) return;

	clearSplitToast();

	const kind = info.kind === 'lap' ? 'lap' : 'checkpoint';
	const title = info.title
		?? ( kind === 'lap' ? 'LAP' : 'CHECKPOINT' );
	const docked = Boolean( info.docked );

	const el = document.createElement( 'div' );
	el.id = TOAST_ID;
	el.className = `split-toast checkpoint-toast ui-panel${ docked ? ' is-docked' : '' }`;
	el.setAttribute( 'role', 'status' );
	el.setAttribute( 'data-testid', kind === 'lap' ? 'lap-toast' : 'checkpoint-toast' );
	el.setAttribute( 'data-kind', kind );

	let html =
		`<div class="checkpoint-toast__title">${ title }</div>` +
		`<div class="checkpoint-toast__sector">${ info.time.toFixed( 3 ) }s</div>`;
	// Lap finish: time only. Checkpoint: Δ vs PB (solo) or race-best splits (race).
	if ( kind !== 'lap' ) {
		const bestTone = deltaTone( info.deltaBest );
		html +=
			'<div class="checkpoint-toast__deltas">' +
				`<span class="checkpoint-toast__delta is-${ bestTone }" data-testid="checkpoint-delta-best">${ formatDelta( info.deltaBest ) }</span>` +
			'</div>';
	}
	el.innerHTML = html;

	const slot = docked ? document.querySelector( '#lap-timer .split-toast-slot' ) : null;
	( slot ?? document.body ).appendChild( el );
	void el.offsetWidth;
	el.classList.add( 'is-visible' );

	window.setTimeout( () => {
		el.classList.remove( 'is-visible' );
		el.classList.add( 'is-hiding' );
		window.setTimeout( () => el.remove(), 400 );
	}, 2200 );
}

/**
 * @param {{
 *   index: number,
 *   total: number,
 *   sectorTime: number,
 *   deltaBest?: number | null,
 *   docked?: boolean,
 * }} info
 */
export function showCheckpointToast( info ) {
	showSplitToast( {
		kind: 'checkpoint',
		title: `CHECKPOINT ${ info.index }/${ info.total }`,
		time: info.sectorTime,
		deltaBest: info.deltaBest,
		docked: info.docked,
	} );
}

/**
 * @param {{
 *   lapTime: number,
 *   docked?: boolean,
 * }} info
 */
export function showLapSplitToast( info ) {
	showSplitToast( {
		kind: 'lap',
		title: 'LAP',
		time: info.lapTime,
		docked: info.docked,
	} );
}

export function clearSplitToast() {
	document.getElementById( TOAST_ID )?.remove();
	document.getElementById( 'checkpoint-toast' )?.remove();
}

export function clearCheckpointToast() {
	clearSplitToast();
}
