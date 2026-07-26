export class VehicleRegistry {

	constructor() {
		/** @type {Map<number, import('./VehicleEntity.js').VehicleEntity>} */
		this._byId = new Map();
		/** @type {Map<import('crashcat').RigidBodyHandle, import('./VehicleEntity.js').VehicleEntity>} */
		this._byBody = new Map();
		this._sorted = [];
		this._dirty = false;
	}

	/**
	 * @param {import('./VehicleEntity.js').VehicleEntity} entity
	 */
	register( entity ) {
		if ( ! Number.isInteger( entity.id ) ) throw new TypeError( 'Vehicle id must be an integer.' );
		if ( this._byId.has( entity.id ) ) throw new Error( `Vehicle id ${ entity.id } is already registered.` );
		this._byId.set( entity.id, entity );
		this._byBody.set( entity.body, entity );
		this._dirty = true;
		return entity;
	}

	get( id ) {
		return this._byId.get( id ) ?? null;
	}

	getByBody( body ) {
		return this._byBody.get( body ) ?? null;
	}

	/**
	 * Recreate selected rigid bodies in stable vehicle-ID order. Removing every
	 * selected body first prevents swap-removal order from leaking old solver
	 * state into a restarted race.
	 * @param {number[]} [ids]
	 */
	recreateBodiesAtSpawns( ids = this.values().map( ( entity ) => entity.id ) ) {
		const selectedIds = new Set( ids.filter( Number.isInteger ) );
		const entities = this.values().filter( ( entity ) => selectedIds.has( entity.id ) );
		for ( const entity of entities ) {
			const previous = entity.detachPhysicsBody();
			this._byBody.delete( previous );
		}
		for ( const entity of entities ) {
			entity.attachFreshBodyAtPose( entity.spawn );
			this._byBody.set( entity.body, entity );
		}
		return entities;
	}

	/**
	 * Recreate one body at an explicit emergency/test pose and update body lookup.
	 * @param {number} id
	 * @param {{position:[number,number,number],angle:number,velocity?:[number,number,number]}} pose
	 */
	recreateBodyAtPose( id, pose ) {
		const entity = this.get( id );
		if ( ! entity ) return null;
		const previous = entity.detachPhysicsBody();
		this._byBody.delete( previous );
		entity.attachFreshBodyAtPose( pose );
		this._byBody.set( entity.body, entity );
		return entity;
	}

	remove( id, options = {} ) {
		const entity = this._byId.get( id );
		if ( ! entity ) return null;
		this._byId.delete( id );
		this._byBody.delete( entity.body );
		this._dirty = true;
		if ( options.dispose !== false ) entity.dispose();
		return entity;
	}

	values() {
		if ( this._dirty ) {
			this._sorted = [ ...this._byId.values() ].sort( ( a, b ) => a.id - b.id );
			this._dirty = false;
		}
		return this._sorted;
	}

	bots() {
		return this.values().filter( ( entity ) => entity.isBot );
	}

	get size() {
		return this._byId.size;
	}

	clear() {
		for ( const entity of this.values() ) entity.dispose();
		this._byId.clear();
		this._byBody.clear();
		this._sorted = [];
		this._dirty = false;
	}

}
