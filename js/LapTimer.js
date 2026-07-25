import * as THREE from 'three';
import { TRACK_CELLS, TYPE_NAMES, computeSpawnPosition } from './Track.js';
import {
	getTrackTargets,
	isMedalUpgrade,
	medalForTime,
	medalRank,
	MEDAL_ORDER,
	newlyUnlockedMedals,
} from './TrackMedals.js';
import { clearMedalToast, showMedalToasts } from './ui/MedalToast.js';
import {
	clearCheckpointToast,
	showCheckpointToast,
	showLapSplitToast,
	checkpointDelta,
} from './ui/CheckpointToast.js';
import { buildTrackGateGeometries, TRACK_GATE_CELL_SIZE } from './maps/TrackGateGeometry.js';

const FINISH = TYPE_NAMES[ 3 ];
const STORAGE_PREFIX = 'racing.bestLap.';
const _tmp = new THREE.Vector3();

/**
 * Ordered checkpoints must all be cleared before finish is valid.
 * Without checkpoints, finish uses the visit-all-cells path instead.
 * @param {boolean} useCheckpoints
 * @param {number} nextCheckpointIndex
 * @param {number} checkpointCount
 * @param {number} visitedCount
 * @param {number} requiredCount
 * @returns {boolean}
 */
export function canCompleteLap( useCheckpoints, nextCheckpointIndex, checkpointCount, visitedCount, requiredCount ) {
	if ( useCheckpoints ) return nextCheckpointIndex >= checkpointCount;
	return visitedCount === requiredCount;
}

/** @type {Record<import('./TrackMedals.js').MedalId, string>} */
const MEDAL_LABEL = {
	bronze: 'B',
	silver: 'S',
	gold: 'G',
	author: 'A',
};

/**
 * @typedef {{
 *   center: THREE.Vector3,
 *   forward: THREE.Vector3,
 *   right: THREE.Vector3,
 *   prevProj: number | null,
 * }} GateLine
 */

function loadBest( key ) {
	try {
		const v = localStorage.getItem( key );
		const n = v !== null ? Number( v ) : NaN;
		return Number.isFinite( n ) ? n : null;
	} catch {
		return null;
	}
}

function saveBest( key, value ) {
	try {
		localStorage.setItem( key, String( value ) );
	} catch { /* ignore */ }
}

function clearBestStorage( key ) {
	try {
		localStorage.removeItem( key );
	} catch { /* ignore */ }
}

/**
 * @param {string} key
 * @returns {{ sectors: number[], cumulative: number[] } | null}
 */
function loadSplits( key ) {
	try {
		const raw = localStorage.getItem( key );
		if ( ! raw ) return null;
		const parsed = JSON.parse( raw );
		if ( ! parsed || ! Array.isArray( parsed.cumulative ) ) return null;
		return {
			sectors: Array.isArray( parsed.sectors ) ? parsed.sectors.map( Number ) : [],
			cumulative: parsed.cumulative.map( Number ),
		};
	} catch {
		return null;
	}
}

/**
 * @param {string} key
 * @param {{ sectors: number[], cumulative: number[] }} value
 */
function saveSplits( key, value ) {
	try {
		localStorage.setItem( key, JSON.stringify( value ) );
	} catch { /* ignore */ }
}

function formatTime( t ) {
	if ( t === null || t === undefined ) return '0:00.00';
	const m = Math.floor( t / 60 );
	const s = t - m * 60;
	return `${ m }:${ s.toFixed( 2 ).padStart( 5, '0' ) }`;
}

/**
 * @param {GateLine} gate
 * @param {THREE.Vector3} position
 * @param {number} cellSize
 * @returns {boolean}
 */
function crossedGate( gate, position, cellSize ) {
	_tmp.copy( position ).sub( gate.center );
	const forwardProj = _tmp.dot( gate.forward );
	const lateralProj = Math.abs( _tmp.dot( gate.right ) );
	const prev = gate.prevProj;
	gate.prevProj = forwardProj;
	if ( prev === null ) return false;
	const onLine = lateralProj <= cellSize * 0.5;
	const noTeleport = Math.abs( forwardProj - prev ) < 5;
	const crossedForward = prev < 0 && forwardProj >= 0;
	return onLine && noTeleport && crossedForward;
}

export class LapTimer {

	/**
	 * @param {Array<[number, number, string, number]> | null} cells
	 * @param {string | null} trackId
	 * @param {{
	 *   storagePrefix?: string,
	 *   splitsStoragePrefix?: string,
	 *   checkpoints?: import('./maps/TrackMap.js').TrackCheckpoint[],
	 *   getGhostSplits?: () => number[] | null,
	 *   shouldShowSplitToasts?: () => boolean,
	 *   isSplitToastsDocked?: () => boolean,
	 *   layout?: 'circuit' | 'point-to-point',
	 * }} [options]
	 */
	constructor( cells, trackId, options = {} ) {
		const prefix = options.storagePrefix ?? STORAGE_PREFIX;
		this.storageKey = prefix + ( trackId || 'default' );
		this.splitsKey = ( options.splitsStoragePrefix ?? 'racing.splits.' ) + ( trackId || 'default' );
		this.trackId = trackId || 'default';
		this.layout = options.layout === 'point-to-point' ? 'point-to-point' : 'circuit';
		this.closed = this.layout === 'circuit';
		this.completed = false;
		this.targets = getTrackTargets( this.trackId );
		this.getGhostSplits = options.getGhostSplits ?? ( () => null );
		this.shouldShowSplitToasts = options.shouldShowSplitToasts ?? ( () => true );
		this.isSplitToastsDocked = options.isSplitToastsDocked ?? ( () => false );
		this.lap = 1;
		this.bestLap = loadBest( this.storageKey );
		this.lastLap = null;
		this.currentLapTime = 0;
		this.running = false;
		this.suppressNextLapToast = false;
		/** @type {'solo' | 'race'} */
		this._hudMode = 'solo';
		/** Best cumulative splits within the active race (CP + finish); empty until lap 1 completes. */
		/** @type {number[]} */
		this.raceReferenceCumulative = [];
		/** @type {number | null} */
		this.raceBestLap = null;

		this.lineCenter = new THREE.Vector3();
		this.lineForward = new THREE.Vector3( 0, 0, 1 );
		this.lineRight = new THREE.Vector3( 1, 0, 0 );
		this.prevForwardProj = null;

		this.cellSize = TRACK_GATE_CELL_SIZE;
		this.requiredCells = new Set();
		this.visitedCells = new Set();

		/** @type {GateLine[]} */
		this.checkpointGates = [];
		this.nextCheckpointIndex = 0;
		this.sectorStartTime = 0;
		/** @type {number[]} */
		this.lapCumulativeSplits = [];
		/** @type {number[]} */
		this.lapSectorSplits = [];
		const savedSplits = loadSplits( this.splitsKey );
		/** @type {number[]} */
		this.bestCumulative = savedSplits?.cumulative ?? [];
		/** @type {number[]} */
		this.bestSectors = savedSplits?.sectors ?? [];

		/** @type {HTMLElement | null} */
		this.medalsEl = null;
		/** @type {Partial<Record<import('./TrackMedals.js').MedalId, HTMLElement>>} */
		this.medalEls = {};

		const list = cells || TRACK_CELLS;
		this.enabled = list.some( ( c ) => c[ 2 ] === FINISH );

		const cps = Array.isArray( options.checkpoints ) ? options.checkpoints : [];
		this.useCheckpoints = cps.length > 0;

		if ( this.enabled ) {
			const spawn = computeSpawnPosition( list );
			this.lineCenter.set( spawn.position[ 0 ], 0, spawn.position[ 2 ] );
			this.lineForward.set( Math.sin( spawn.angle ), 0, Math.cos( spawn.angle ) );
			this.lineRight.set( this.lineForward.z, 0, - this.lineForward.x );

			if ( this.useCheckpoints ) {
				this.checkpointGates = buildTrackGateGeometries( list, cps, { closed: this.closed } ).map(
					( gate ) => ( {
						center: new THREE.Vector3( gate.center.x, gate.center.y, gate.center.z ),
						forward: new THREE.Vector3( gate.forward.x, gate.forward.y, gate.forward.z ),
						right: new THREE.Vector3( gate.right.x, gate.right.y, gate.right.z ),
						prevProj: null,
					} ),
				);
			} else {
				for ( const c of list ) {
					if ( c[ 2 ] !== FINISH ) this.requiredCells.add( c[ 0 ] + ',' + c[ 1 ] );
				}
			}

			this.buildUI();
		}
	}

	buildUI() {
		document.getElementById( 'lap-timer' )?.remove();

		const placeholder = formatTime( null );
		const el = document.createElement( 'div' );
		el.id = 'lap-timer';
		el.className = 'ui-panel';
		el.innerHTML =
			`<div class="row"><span class="label">${ this.closed ? 'LAP' : 'SPRINT' }</span><span class="lap">${ this.closed ? '1' : '0%' }</span></div>` +
			`<div class="current">${ placeholder }</div>` +
			`<div class="row stat"><span class="label">LAST</span><span class="last">${ placeholder }</span></div>` +
			`<div class="row stat"><span class="label">BEST</span><span class="best">${ formatTime( this.bestLap ) }</span></div>` +
			this._medalsMarkup() +
			'<div class="split-toast-slot" data-testid="split-toast-slot"></div>';
		document.body.appendChild( el );

		this.lapEl = el.querySelector( '.lap' );
		this.currentEl = el.querySelector( '.current' );
		this.lastEl = el.querySelector( '.last' );
		this.bestEl = el.querySelector( '.best' );
		this.medalsEl = el.querySelector( '.medals' );
		this.medalEls = {};
		if ( this.medalsEl ) {
			for ( const id of MEDAL_ORDER ) {
				const chip = this.medalsEl.querySelector( `[data-medal="${ id }"]` );
				if ( chip ) this.medalEls[ id ] = /** @type {HTMLElement} */ ( chip );
			}
		}

		this._updateMedals();
	}

	_medalsMarkup() {
		if ( ! this.targets ) return '';
		const chips = MEDAL_ORDER.map( ( id ) => {
			const target = this.targets[ id ];
			return (
				`<div class="medal" data-medal="${ id }" data-testid="medal-${ id }">` +
					`<span class="medal__badge" aria-hidden="true">${ MEDAL_LABEL[ id ] }</span>` +
					`<span class="medal__time">${ formatTime( target ) }</span>` +
				'</div>'
			);
		} ).join( '' );
		return `<div class="medals" data-testid="lap-medals" aria-label="Target medals">${ chips }</div>`;
	}

	_updateMedals( flashId = null ) {
		if ( ! this.targets || ! this.medalsEl ) return;
		const earned = medalForTime( this.bestLap, this.targets );
		const earnedRank = medalRank( earned );
		for ( const id of MEDAL_ORDER ) {
			const chip = this.medalEls[ id ];
			if ( ! chip ) continue;
			const rank = medalRank( id );
			const isEarned = earnedRank >= rank;
			const isCurrent = earned === id;
			chip.classList.toggle( 'is-earned', isEarned );
			chip.classList.toggle( 'is-current', isCurrent );
			chip.classList.toggle( 'is-locked', ! isEarned );
			chip.setAttribute( 'aria-label', `${ id } ${ formatTime( this.targets[ id ] ) }${ isEarned ? ', earned' : '' }` );
		}
		if ( flashId && this.medalEls[ flashId ] ) {
			const chip = this.medalEls[ flashId ];
			chip.classList.remove( 'is-flash' );
			void chip.offsetWidth;
			chip.classList.add( 'is-flash' );
		}
	}

	_resetLapProgress() {
		this.nextCheckpointIndex = 0;
		this.sectorStartTime = 0;
		this.lapCumulativeSplits = [];
		this.lapSectorSplits = [];
		this.visitedCells.clear();
		this.prevForwardProj = null;
		for ( const gate of this.checkpointGates ) gate.prevProj = null;
	}

	/**
	 * @param {number} index
	 * @param {number} cumulative
	 */
	_onCheckpoint( index, cumulative ) {
		const sector = cumulative - this.sectorStartTime;
		this.lapSectorSplits.push( sector );
		this.lapCumulativeSplits.push( cumulative );
		this.sectorStartTime = cumulative;
		this.nextCheckpointIndex = index + 1;

		const reference = this._hudMode === 'race'
			? this.raceReferenceCumulative
			: this.bestCumulative;
		const deltaBest = checkpointDelta( cumulative, reference, index );
		// First CP: sector time from start; later CPs: cumulative lap time to this gate.
		const displayTime = index === 0 ? sector : cumulative;

		if ( this.shouldShowSplitToasts() ) {
			showCheckpointToast( {
				index: index + 1,
				total: this.checkpointGates.length,
				sectorTime: displayTime,
				deltaBest,
				docked: this.isSplitToastsDocked(),
			} );
		}
	}

	update( dt, position, hasInput ) {
		if ( ! this.enabled ) return null;
		if ( this.completed ) return null;
		if ( ! this.running && ! hasInput ) return null;
		this.running = true;

		this.currentLapTime += dt;
		this.currentEl.textContent = formatTime( this.currentLapTime );

		if ( this.useCheckpoints ) {
			while ( this.nextCheckpointIndex < this.checkpointGates.length ) {
				const gate = this.checkpointGates[ this.nextCheckpointIndex ];
				if ( ! crossedGate( gate, position, this.cellSize ) ) break;
				this._onCheckpoint( this.nextCheckpointIndex, this.currentLapTime );
			}
		} else {
			const gx = Math.floor( position.x / this.cellSize );
			const gz = Math.floor( position.z / this.cellSize );
			const key = gx + ',' + gz;
			if ( this.requiredCells.has( key ) ) this.visitedCells.add( key );
		}

		_tmp.copy( position ).sub( this.lineCenter );
		const forwardProj = _tmp.dot( this.lineForward );
		const lateralProj = Math.abs( _tmp.dot( this.lineRight ) );

		/** @type {{
		 *   isBest: boolean,
		 *   lapTime: number,
		 *   splits: number[],
		 *   medalEarned: import('./TrackMedals.js').MedalId | null,
		 * } | null} */
		let completed = null;

		if ( this.prevForwardProj !== null ) {
			const onLine = lateralProj <= this.cellSize * 0.5;
			const noTeleport = Math.abs( forwardProj - this.prevForwardProj ) < 5;
			const crossedForward = this.prevForwardProj < 0 && forwardProj >= 0;

			if ( onLine && noTeleport && crossedForward ) {
				const canFinish = canCompleteLap(
					this.useCheckpoints,
					this.nextCheckpointIndex,
					this.checkpointGates.length,
					this.visitedCells.size,
					this.requiredCells.size,
				);
				if ( canFinish ) completed = this.completeLap();
				if ( ! this.useCheckpoints ) this.visitedCells.clear();
			}
		}

		this.prevForwardProj = forwardProj;
		return completed;
	}

	reset() {
		this.lap = 1;
		this.currentLapTime = 0;
		this.lastLap = null;
		this.running = false;
		this.completed = false;
		this.suppressNextLapToast = false;
		this._resetLapProgress();
		this._resetRaceReference();
		this._updateDisplay();
	}

	/** Reset lap progress to start without clearing best / lap count. */
	softResetToStart() {
		this.currentLapTime = 0;
		this.running = false;
		this.suppressNextLapToast = false;
		this._resetLapProgress();
		this._updateDisplay();
	}

	/**
	 * Arm timer near finish so the player only needs to cross the line.
	 * @param {number} elapsed
	 * @param {{ suppressLapToast?: boolean }} [options]
	 */
	armFinishApproach( elapsed, options = {} ) {
		const t = Number.isFinite( elapsed ) ? Math.max( 0, elapsed ) : 0;
		this.running = true;
		this.currentLapTime = t;
		this.suppressNextLapToast = Boolean( options.suppressLapToast );
		this.nextCheckpointIndex = this.checkpointGates.length;
		this.sectorStartTime = t;
		this.lapCumulativeSplits = this.bestCumulative.length
			? this.bestCumulative.slice( 0, this.checkpointGates.length )
			: [];
		this.lapSectorSplits = this.bestSectors.length
			? this.bestSectors.slice( 0, this.checkpointGates.length )
			: [];
		this.visitedCells = new Set( this.requiredCells );
		this.prevForwardProj = null;
		for ( const gate of this.checkpointGates ) gate.prevProj = null;
		this._updateDisplay();
	}

	clearBest() {
		this.bestLap = null;
		this.bestCumulative = [];
		this.bestSectors = [];
		clearBestStorage( this.storageKey );
		clearBestStorage( this.splitsKey );
		clearMedalToast();
		clearCheckpointToast();
		if ( this.enabled ) {
			this.bestEl.textContent = formatTime( this.bestLap );
			this._updateMedals();
		}
	}

	_updateDisplay() {
		if ( ! this.enabled ) return;
		this.lapEl.textContent = this.closed ? String( this.lap ) : '0%';
		this.currentEl.textContent = formatTime( this.currentLapTime );
		this.lastEl.textContent = formatTime( this.lastLap );
		this.bestEl.textContent = formatTime( this.bestLap );
		this._updateMedals();
	}

	/**
	 * @param {'solo' | 'race'} mode
	 */
	setHudMode( mode ) {
		const next = mode === 'race' ? 'race' : 'solo';
		const changed = next !== this._hudMode;
		this._hudMode = next;
		if ( changed && next === 'race' ) this._resetRaceReference();
		const el = document.getElementById( 'lap-timer' );
		if ( ! el ) return;
		el.classList.toggle( 'is-race-mode', this._hudMode === 'race' );
	}

	setProgress( progress ) {
		if ( this.closed || ! this.lapEl ) return;
		const value = Math.max( 0, Math.min( 1, Number( progress ) || 0 ) );
		this.lapEl.textContent = `${ Math.round( value * 100 ) }%`;
	}

	_resetRaceReference() {
		this.raceReferenceCumulative = [];
		this.raceBestLap = null;
	}

	completeLap() {
		const lapTime = this.currentLapTime;
		const suppressLapToast = this.suppressNextLapToast;
		this.suppressNextLapToast = false;
		const splits = this.lapCumulativeSplits.slice();
		const sectors = this.lapSectorSplits.slice();
		// Final sector to finish line.
		sectors.push( lapTime - this.sectorStartTime );
		splits.push( lapTime );

		const prevMedal = medalForTime( this.bestLap, this.targets );
		const isBest = this.bestLap === null || lapTime < this.bestLap;
		const raceHud = this._hudMode === 'race';
		const isRaceBest = raceHud && ( this.raceBestLap === null || lapTime < this.raceBestLap );
		/** @type {import('./TrackMedals.js').MedalId | null} */
		let medalEarned = null;

		this.lastLap = lapTime;
		if ( ! raceHud && isBest ) {
			this.bestLap = lapTime;
			saveBest( this.storageKey, this.bestLap );
			this.bestCumulative = splits.slice();
			this.bestSectors = sectors.slice();
			saveSplits( this.splitsKey, {
				sectors: this.bestSectors,
				cumulative: this.bestCumulative,
			} );
		}
		if ( isRaceBest ) {
			this.raceBestLap = lapTime;
			this.raceReferenceCumulative = splits.slice();
		}

		if ( this.closed ) {
			this.lap += 1;
			this.currentLapTime = 0;
			this._resetLapProgress();
		} else {
			this.completed = true;
			this.running = false;
		}

		this.lapEl.textContent = this.closed ? String( this.lap ) : '100%';
		this.lastEl.textContent = formatTime( this.lastLap );
		this.bestEl.textContent = formatTime( this.bestLap );

		if ( ! raceHud ) {
			const nextMedal = medalForTime( this.bestLap, this.targets );
			const upgraded = isBest && isMedalUpgrade( nextMedal, prevMedal );
			this._updateMedals( upgraded ? nextMedal : null );
			if ( upgraded ) {
				const unlocked = newlyUnlockedMedals( nextMedal, prevMedal );
				if ( unlocked.length ) {
					medalEarned = unlocked[ unlocked.length - 1 ] ?? null;
					showMedalToasts( unlocked );
				}
			}
		}

		if ( this.shouldShowSplitToasts() && ! suppressLapToast ) {
			showLapSplitToast( {
				lapTime,
				docked: this.isSplitToastsDocked(),
			} );
		}

		const color = raceHud
			? ( isRaceBest ? '#69b200' : '#e85d5d' )
			: ( isBest ? '#69b200' : '#e85d5d' );
		this.currentEl.animate(
			[ { color }, { color }, { color: '#ffffff' } ],
			{ duration: 1200, easing: 'ease-out' }
		);

		return { isBest: raceHud ? false : isBest, lapTime, splits, medalEarned };
	}

}
