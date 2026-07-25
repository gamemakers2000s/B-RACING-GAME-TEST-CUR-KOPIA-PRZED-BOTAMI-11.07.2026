import { Vehicle } from '../Vehicle.js';
import { createSphereBody } from '../Physics.js';
import { VehicleEntity } from './VehicleEntity.js';

export class VehicleFactory {

	/**
	 * @param {{
	 *   world: import('crashcat').World,
	 *   scene: import('three').Scene,
	 *   models: Record<string, import('three').Object3D>,
	 * }} options
	 */
	constructor( options ) {
		this.world = options.world;
		this.scene = options.scene;
		this.models = options.models;
	}

	/**
	 * @param {{
	 *   id: number,
	 *   modelId: string,
	 *   driver: import('../drivers/PlayerDriver.js').PlayerDriver | import('../drivers/BotDriver.js').BotDriver,
	 *   spawn: { position: [number,number,number], angle: number },
	 *   isBot?: boolean,
	 * }} options
	 */
	create( options ) {
		const modelId = this.models[ options.modelId ]
			? options.modelId
			: 'vehicle-truck-yellow';
		const model = this.models[ modelId ];
		if ( ! model ) throw new Error( `Vehicle model "${ options.modelId }" is unavailable.` );
		const body = createSphereBody( this.world, options.spawn.position );
		const vehicle = new Vehicle();
		vehicle.rigidBody = body;
		vehicle.physicsWorld = this.world;
		const group = vehicle.init( model, modelId );
		this.scene.add( group );
		const entity = new VehicleEntity( {
			id: options.id,
			vehicle,
			body,
			world: this.world,
			driver: options.driver,
			scene: this.scene,
			spawn: options.spawn,
			isBot: options.isBot,
			modelId,
		} );
		entity.resetToSpawn();
		return entity;
	}

}
