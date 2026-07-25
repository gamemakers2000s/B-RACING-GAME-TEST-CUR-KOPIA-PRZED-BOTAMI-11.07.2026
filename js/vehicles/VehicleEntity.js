import * as THREE from 'three';
import { rigidBody } from 'crashcat';
import { createSphereBody } from '../Physics.js';

const _up = new THREE.Vector3( 0, 1, 0 );

export class VehicleEntity {

	/**
	 * @param {{
	 *   id: number,
	 *   vehicle: import('../Vehicle.js').Vehicle,
	 *   body: import('crashcat').RigidBodyHandle,
	 *   world: import('crashcat').World,
	 *   driver: import('../drivers/PlayerDriver.js').PlayerDriver | import('../drivers/BotDriver.js').BotDriver,
	 *   scene: THREE.Scene,
	 *   spawn: { position: [number,number,number], angle: number },
	 *   isBot?: boolean,
	 *   width?: number,
	 *   length?: number,
	 *   modelId?: string,
	 * }} options
	 */
	constructor( options ) {
		this.id = options.id;
		this.vehicle = options.vehicle;
		this.body = options.body;
		this.world = options.world;
		this.driver = options.driver;
		this.scene = options.scene;
		this.isBot = Boolean( options.isBot );
		this.isActive = true;
		this.width = options.width ?? 1.15;
		this.length = options.length ?? 2.2;
		this.modelId = options.modelId ?? 'vehicle-truck-yellow';
		this.spawn = {
			position: /** @type {[number, number, number]} */ ( [
				options.spawn.position[ 0 ],
				options.spawn.position[ 1 ],
				options.spawn.position[ 2 ],
			] ),
			angle: options.spawn.angle,
		};
		this.contacts = 0;
		this.contactSequence = 0;
		/** @type {{ sequence: number, tick: number, otherVehicleId: number, planarRelativeSpeed: number } | null} */
		this.lastContactEvent = null;
		/** @type {Array<{ sequence: number, tick: number, otherVehicleId: number, planarRelativeSpeed: number }>} */
		this.contactEvents = [];
		this.outOfBounds = false;
		this.vehicle.outOfBoundsHandler = () => {
			if ( this.isBot ) {
				this.outOfBounds = true;
			} else {
				this.resetToSpawn();
			}
			return true;
		};
	}

	/**
	 * @param {number} dt
	 * @param {{x:number,z:number,touchActive?:boolean}} [input]
	 */
	update( dt, input ) {
		if ( ! this.isActive ) return;
		const value = input ?? this.driver.getLegacyInput();
		this.vehicle.update( dt, value );
	}

	setSpawn( spawn ) {
		this.spawn = {
			position: /** @type {[number, number, number]} */ ( [
				spawn.position[ 0 ],
				spawn.position[ 1 ],
				spawn.position[ 2 ],
			] ),
			angle: spawn.angle,
		};
	}

	resetToSpawn() {
		this.resetToPose( this.spawn );
	}

	/**
	 * Remove the current body before a registry-coordinated deterministic
	 * recreation. No simulation step may occur before attachFreshBodyAtPose().
	 */
	detachPhysicsBody() {
		const previous = this.body;
		rigidBody.remove( this.world, previous );
		return previous;
	}

	/**
	 * Create a fresh crashcat body so contact, broadphase, sleep, and solver
	 * caches match a newly launched race.
	 * @param {{
	 *   position: [number,number,number],
	 *   angle: number,
	 *   velocity?: [number,number,number],
	 * }} pose
	 */
	attachFreshBodyAtPose( pose ) {
		this.body = createSphereBody( this.world, pose.position );
		this.vehicle.rigidBody = this.body;
		this.resetToPose( pose );
		return this.body;
	}

	/**
	 * @param {{
	 *   position: [number,number,number],
	 *   angle: number,
	 *   velocity?: [number,number,number],
	 * }} pose
	 */
	resetToPose( pose ) {
		const [ x, y, z ] = pose.position;
		const velocity = pose.velocity ?? [ 0, 0, 0 ];
		const angle = Number.isFinite( pose.angle ) ? pose.angle : 0;
		const vehicle = this.vehicle;

		vehicle.spherePos.set( x, y, z );
		vehicle.sphereVel.set( velocity[ 0 ], velocity[ 1 ], velocity[ 2 ] );
		vehicle.prevModelPos.set( x, y - 0.5, z );
		vehicle.container.position.set( x, y - 0.5, z );
		vehicle.container.quaternion.setFromAxisAngle( _up, angle );
		vehicle.linearSpeed = 0;
		vehicle.angularSpeed = 0;
		vehicle.acceleration = 0;
		vehicle.modelVelocity.set( velocity[ 0 ], velocity[ 1 ], velocity[ 2 ] );
		vehicle.inputX = 0;
		vehicle.inputZ = 0;
		vehicle.driftIntensity = 0;
		if ( vehicle.bodyNode ) {
			vehicle.bodyNode.rotation.set( 0, 0, 0 );
			vehicle.bodyNode.position.y = 0.3;
		}
		for ( const wheel of vehicle.wheels ) wheel.rotation.set( 0, 0, 0 );

		rigidBody.setPosition( this.world, this.body, [ x, y, z ], false );
		rigidBody.clearForces( this.body );
		rigidBody.setLinearVelocity( this.world, this.body, velocity );
		rigidBody.setAngularVelocity( this.world, this.body, [ 0, 0, 0 ] );
		this.outOfBounds = false;
	}

	/**
	 * @param {{
	 *   tick: number,
	 *   otherVehicleId: number,
	 *   planarRelativeSpeed: number,
	 * }} event
	 */
	noteContact( event ) {
		this.contacts ++;
		this.contactSequence ++;
		const record = Object.freeze( {
			sequence: this.contactSequence,
			tick: event.tick | 0,
			otherVehicleId: event.otherVehicleId | 0,
			planarRelativeSpeed: Number.isFinite( event.planarRelativeSpeed )
				? event.planarRelativeSpeed
				: 0,
		} );
		this.lastContactEvent = record;
		this.contactEvents.push( record );
		if ( this.contactEvents.length > 32 ) this.contactEvents.shift();
	}

	consumeContactEvents() {
		const events = this.contactEvents.slice();
		this.contactEvents.length = 0;
		return events;
	}

	dispose() {
		if ( ! this.isActive ) return;
		this.isActive = false;
		this.vehicle.outOfBoundsHandler = null;
		this.vehicle.container.removeFromParent();
		rigidBody.remove( this.world, this.body );
	}

}
