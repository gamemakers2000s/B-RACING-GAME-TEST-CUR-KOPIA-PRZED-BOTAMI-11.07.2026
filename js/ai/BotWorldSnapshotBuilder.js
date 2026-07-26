function freezeVector( x, y, z ) {
	return Object.freeze( { x, y, z } );
}

function vehicleForward( quaternion ) {
	const x = 2 * ( quaternion.x * quaternion.z + quaternion.w * quaternion.y );
	const y = 2 * ( quaternion.y * quaternion.z - quaternion.w * quaternion.x );
	const z = 1 - 2 * ( quaternion.x * quaternion.x + quaternion.y * quaternion.y );
	const length = Math.hypot( x, y, z );
	return length > 1e-9
		? freezeVector( x / length, y / length, z / length )
		: freezeVector( 0, 0, 1 );
}

export class BotWorldSnapshotBuilder {

	/**
	 * @param {import('../vehicles/VehicleRegistry.js').VehicleRegistry} registry
	 */
	constructor( registry ) {
		this.registry = registry;
	}

	/**
	 * @param {{
	 *   tick: number,
	 *   progressById: Map<number, ReturnType<import('./progress/TrackProgressTracker.js').TrackProgressTracker['getState']>>,
	 *   botStates?: Map<number, any>,
	 *   raceState?: Record<string, unknown>,
	 * }} value
	 */
	build( value ) {
		const vehicles = [];
		for ( const entity of this.registry.values() ) {
			const vehicle = entity.vehicle;
			const position = vehicle.spherePos;
			const velocity = vehicle.sphereVel;
			const quaternion = vehicle.container.quaternion;
			const angularVelocity = entity.body?.motionProperties?.angularVelocity ?? [ 0, 0, 0 ];
			const progress = value.progressById.get( entity.id );
			const botState = value.botStates?.get( entity.id );
			vehicles.push( Object.freeze( {
				id: entity.id,
				position: freezeVector( position.x, position.y, position.z ),
				rotation: Object.freeze( {
					x: quaternion.x,
					y: quaternion.y,
					z: quaternion.z,
					w: quaternion.w,
				} ),
				velocity: freezeVector( velocity.x, velocity.y, velocity.z ),
				angularVelocity: freezeVector(
					angularVelocity[ 0 ] ?? 0,
					angularVelocity[ 1 ] ?? 0,
					angularVelocity[ 2 ] ?? 0,
				),
				forward: vehicleForward( quaternion ),
				speed: Math.hypot( velocity.x, velocity.z ),
				trackS: progress?.s ?? 0,
				trackProgress: progress?.progress ?? 0,
				lateralError: progress?.lateralError ?? 0,
				headingDot: progress?.headingDot ?? 1,
				pathCursor: progress?.cursor ?? 0,
				lap: progress?.lap ?? 0,
				width: entity.width,
				length: entity.length,
				isBot: entity.isBot,
				isActive: entity.isActive,
				contacts: entity.contacts,
				collisionRadius: 0.5,
				lastContactEvent: entity.lastContactEvent
					? Object.freeze( { ...entity.lastContactEvent } )
					: null,
				intendedLateralOffset: botState?.targetOffset ?? progress?.lateralError ?? 0,
				laneChangeSeconds: botState?.laneChangeSeconds ?? 0.9,
				recoveryState: botState?.recoveryState ?? 'NORMAL',
			} ) );
		}
		return Object.freeze( {
			tick: value.tick,
			vehicles: Object.freeze( vehicles ),
			staticObstacles: Object.freeze( [] ),
			raceState: Object.freeze( { ...( value.raceState ?? {} ) } ),
		} );
	}

}
