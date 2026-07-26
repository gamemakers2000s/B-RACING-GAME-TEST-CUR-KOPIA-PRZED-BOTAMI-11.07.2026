import * as THREE from 'three';
import { PLAYER_VEHICLE_ID } from '../ai/config/BotConstants.js';
import { labelForVehicleId } from '../race/RaceLabels.js';

const MAX_LABEL_DISTANCE = 55;
const LABEL_Y_OFFSET = 1.7;

/**
 * World-projected HTML nameplates for race vehicles (position + name).
 */
export class RaceNameplates {

	/**
	 * @param {{
	 *   camera: import('three').Camera,
	 * }} options
	 */
	constructor( options ) {
		this.camera = options.camera;
		/** @type {HTMLElement | null} */
		this.root = null;
		/** @type {Map<number, HTMLElement>} */
		this._plates = new Map();
		this._world = new THREE.Vector3();
		this._ndc = new THREE.Vector3();
		this._createDom();
	}

	_createDom() {
		document.getElementById( 'race-nameplates' )?.remove();
		const el = document.createElement( 'div' );
		el.id = 'race-nameplates';
		el.className = 'race-nameplates';
		el.setAttribute( 'data-testid', 'race-nameplates' );
		el.hidden = true;
		document.body.appendChild( el );
		this.root = el;
	}

	show() {
		if ( this.root ) this.root.hidden = false;
	}

	hide() {
		if ( this.root ) this.root.hidden = true;
		for ( const plate of this._plates.values() ) {
			plate.style.display = 'none';
		}
	}

	/**
	 * @param {{
	 *   id: number,
	 *   position: { x: number, y?: number, z: number },
	 *   label?: string,
	 *   positionRank?: number | null,
	 * }[]} vehicles
	 */
	syncVehicles( vehicles ) {
		if ( ! this.root ) return;
		const seen = new Set();
		for ( const vehicle of vehicles ) {
			seen.add( vehicle.id );
			let plate = this._plates.get( vehicle.id );
			if ( ! plate ) {
				plate = document.createElement( 'div' );
				plate.className = 'race-nameplate';
				plate.setAttribute( 'data-testid', `race-nameplate-${ vehicle.id }` );
				if ( vehicle.id === PLAYER_VEHICLE_ID ) plate.classList.add( 'is-player' );
				plate.innerHTML =
					'<span class="race-nameplate__pos" data-testid="race-nameplate-pos"></span>' +
					'<span class="race-nameplate__name" data-testid="race-nameplate-name"></span>';
				this.root.appendChild( plate );
				this._plates.set( vehicle.id, plate );
			}
			this._fillPlate( plate, vehicle );
		}
		for ( const [ id, plate ] of this._plates ) {
			if ( ! seen.has( id ) ) {
				plate.remove();
				this._plates.delete( id );
			}
		}
	}

	/**
	 * @param {HTMLElement} plate
	 * @param {{
	 *   label?: string,
	 *   id: number,
	 *   positionRank?: number | null,
	 * }} vehicle
	 */
	_fillPlate( plate, vehicle ) {
		const posEl = plate.querySelector( '.race-nameplate__pos' );
		const nameEl = plate.querySelector( '.race-nameplate__name' );
		const rank = vehicle.positionRank;
		if ( posEl ) {
			posEl.textContent = Number.isFinite( rank ) && /** @type {number} */ ( rank ) > 0
				? `P${ rank }`
				: 'P-';
		}
		if ( nameEl ) {
			nameEl.textContent = vehicle.label ?? labelForVehicleId( vehicle.id );
		}
	}

	/**
	 * @param {{
	 *   id: number,
	 *   position: { x: number, y?: number, z: number },
	 *   label?: string,
	 *   positionRank?: number | null,
	 * }[]} vehicles
	 */
	update( vehicles ) {
		if ( ! this.root || this.root.hidden || ! this.camera ) return;
		const camPos = this.camera.position;
		for ( const vehicle of vehicles ) {
			const plate = this._plates.get( vehicle.id );
			if ( ! plate ) continue;
			this._fillPlate( plate, vehicle );
			const y = ( vehicle.position.y ?? 0 ) + LABEL_Y_OFFSET;
			this._world.set( vehicle.position.x, y, vehicle.position.z );
			const dist = camPos.distanceTo( this._world );
			if ( dist > MAX_LABEL_DISTANCE ) {
				plate.style.display = 'none';
				continue;
			}
			this._ndc.copy( this._world ).project( this.camera );
			if ( this._ndc.z > 1 || this._ndc.x < - 1.2 || this._ndc.x > 1.2 || this._ndc.y < - 1.2 || this._ndc.y > 1.2 ) {
				plate.style.display = 'none';
				continue;
			}
			const x = ( this._ndc.x * 0.5 + 0.5 ) * window.innerWidth;
			const screenY = ( - this._ndc.y * 0.5 + 0.5 ) * window.innerHeight;
			plate.style.display = 'flex';
			plate.style.transform = `translate(-50%, -100%) translate(${ x }px, ${ screenY }px)`;
		}
	}

	destroy() {
		this.root?.remove();
		this.root = null;
		this._plates.clear();
	}

}
