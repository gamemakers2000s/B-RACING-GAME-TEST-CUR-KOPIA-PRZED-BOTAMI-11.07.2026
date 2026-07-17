/**
 * @typedef {import('../TrackMedals.js').MedalId} MedalId
 */

/** @type {Record<MedalId, string>} */
const MEDAL_TITLE = {
	bronze: 'Bronze',
	silver: 'Silver',
	gold: 'Gold',
	author: 'Author',
};

/** @type {Record<MedalId, string>} */
const MEDAL_BADGE = {
	bronze: 'B',
	silver: 'S',
	gold: 'G',
	author: 'A',
};

const TOAST_MS = 2200;
const GAP_MS = 280;

/** @type {ReturnType<typeof setTimeout> | null} */
let hideTimer = null;
/** @type {ReturnType<typeof setTimeout> | null} */
let queueTimer = null;
/** @type {MedalId[]} */
let queue = [];
let showing = false;

/**
 * Queue newly unlocked medals (weakest → strongest) and show them one by one.
 * @param {MedalId[]} medalIds
 */
export function showMedalToasts( medalIds ) {
	if ( ! Array.isArray( medalIds ) || medalIds.length === 0 ) return;
	queue.push( ...medalIds );
	if ( ! showing ) pumpQueue();
}

/**
 * Show a short non-blocking toast for a newly unlocked medal.
 * Prefer `showMedalToasts` when multiple tiers unlock at once.
 * @param {MedalId} medalId
 */
export function showMedalToast( medalId ) {
	showMedalToasts( [ medalId ] );
}

function pumpQueue() {
	if ( queue.length === 0 ) {
		showing = false;
		return;
	}

	showing = true;
	const medalId = queue.shift();
	if ( ! medalId ) {
		showing = false;
		return;
	}

	presentToast( medalId, () => {
		queueTimer = setTimeout( () => {
			queueTimer = null;
			pumpQueue();
		}, GAP_MS );
	} );
}

/**
 * @param {MedalId} medalId
 * @param {() => void} onDone
 */
function presentToast( medalId, onDone ) {
	if ( typeof document === 'undefined' ) {
		onDone();
		return;
	}

	const existing = document.getElementById( 'medal-toast' );
	if ( existing ) existing.remove();
	if ( hideTimer !== null ) {
		clearTimeout( hideTimer );
		hideTimer = null;
	}

	const title = MEDAL_TITLE[ medalId ];
	if ( ! title ) {
		onDone();
		return;
	}

	const el = document.createElement( 'div' );
	el.id = 'medal-toast';
	el.className = 'medal-toast ui-panel';
	el.setAttribute( 'role', 'status' );
	el.setAttribute( 'data-testid', 'medal-toast' );
	el.setAttribute( 'data-medal', medalId );
	el.innerHTML =
		`<span class="medal-toast__badge" aria-hidden="true">${ MEDAL_BADGE[ medalId ] }</span>` +
		'<div class="medal-toast__copy">' +
			`<div class="medal-toast__title">${ title }</div>` +
			'<div class="medal-toast__sub">New medal unlocked</div>' +
		'</div>';

	document.body.appendChild( el );
	void el.offsetWidth;
	el.classList.add( 'is-visible' );

	hideTimer = setTimeout( () => {
		el.classList.remove( 'is-visible' );
		el.classList.add( 'is-hiding' );
		const finish = () => {
			el.remove();
			if ( hideTimer !== null ) {
				clearTimeout( hideTimer );
				hideTimer = null;
			}
			onDone();
		};
		el.addEventListener( 'transitionend', finish, { once: true } );
		hideTimer = setTimeout( finish, 400 );
	}, TOAST_MS );
}

/** Remove any active toast and pending queue (e.g. on destroy / reset). */
export function clearMedalToast() {
	queue = [];
	showing = false;
	if ( hideTimer !== null ) {
		clearTimeout( hideTimer );
		hideTimer = null;
	}
	if ( queueTimer !== null ) {
		clearTimeout( queueTimer );
		queueTimer = null;
	}
	document.getElementById( 'medal-toast' )?.remove();
}
