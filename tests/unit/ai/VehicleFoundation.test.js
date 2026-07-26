import { describe, expect, it } from 'vitest';
import { BotDriver } from '../../../js/drivers/BotDriver.js';
import { createSpawnGrid, validateSpawnGrid } from '../../../js/ai/SpawnGrid.js';
import { buildTrackNavigation } from '../../../js/ai/track/TrackNavigationBuilder.js';
import { TRACK_CELLS } from '../../../js/Track.js';
import { VehicleRegistry } from '../../../js/vehicles/VehicleRegistry.js';

describe( 'BotDriver', () => {
	it( 'maps throttle and braking to the existing Vehicle input contract', () => {
		const driver = new BotDriver();
		driver.setInput( { throttle: 0.5, brake: 0, steer: - 0.25 } );
		expect( driver.getLegacyInput() ).toEqual( { x: - 0.25, z: 0.5, touchActive: false } );
		driver.setInput( { throttle: 0, brake: 0.75, steer: 0.5 } );
		expect( driver.getLegacyInput() ).toEqual( { x: 0.5, z: - 0.75, touchActive: false } );
	} );
} );

describe( 'VehicleRegistry', () => {
	it( 'returns stable integer-id order independent of registration order', () => {
		const registry = new VehicleRegistry();
		const entityA = /** @type {any} */ ( { id: 1002, body: {}, isBot: true } );
		const entityB = /** @type {any} */ ( { id: 0, body: {}, isBot: false } );
		const entityC = /** @type {any} */ ( { id: 1001, body: {}, isBot: true } );
		registry.register( entityA );
		registry.register( entityB );
		registry.register( entityC );
		expect( registry.values().map( ( entity ) => entity.id ) ).toEqual( [ 0, 1001, 1002 ] );
		expect( registry.getByBody( entityC.body ) ).toBe( entityC );
	} );

	it( 'recreates bodies in stable ID order and refreshes body lookup', () => {
		const calls = [];
		const makeEntity = ( id ) => {
			const entity = {
				id,
				body: { id: `old-${ id }` },
				spawn: { position: [ id, 0.5, 0 ], angle: 0 },
				isBot: id !== 0,
				detachPhysicsBody() {
					calls.push( `detach-${ id }` );
					return this.body;
				},
				attachFreshBodyAtPose( pose ) {
					calls.push( `attach-${ id }` );
					expect( pose ).toBe( this.spawn );
					this.body = { id: `new-${ id }` };
				},
			};
			return /** @type {any} */ ( entity );
		};
		const registry = new VehicleRegistry();
		const bot = makeEntity( 1001 );
		const player = makeEntity( 0 );
		registry.register( bot );
		registry.register( player );

		registry.recreateBodiesAtSpawns();

		expect( calls ).toEqual( [ 'detach-0', 'detach-1001', 'attach-0', 'attach-1001' ] );
		expect( registry.getByBody( player.body ) ).toBe( player );
		expect( registry.getByBody( bot.body ) ).toBe( bot );
	} );
} );

describe( 'SpawnGrid', () => {
	it( 'places five bots without overlap in stable id order', () => {
		const navigation = buildTrackNavigation( {
			id: 'default',
			cells: TRACK_CELLS,
			checkpoints: [],
		}, { useCache: false } );
		const grid = createSpawnGrid( navigation, 5, {
			position: [ 3.74625, 0.5, 3.74625 ],
			angle: 0,
		} );
		expect( grid.map( ( spawn ) => spawn.id ) ).toEqual( [ 0, 1001, 1002, 1003, 1004, 1005 ] );
		expect( validateSpawnGrid( grid ) ).toEqual( { valid: true, errors: [] } );
	} );

	it( 'assigns the player to the final slot without changing grid geometry', () => {
		const navigation = buildTrackNavigation( {
			id: 'default',
			cells: TRACK_CELLS,
			checkpoints: [],
		}, { useCache: false } );
		const front = createSpawnGrid( navigation, 5, {
			position: [ 3.74625, 0.5, 3.74625 ],
			angle: 0,
		} );
		const playerLast = createSpawnGrid( navigation, 5, {
			position: [ 3.74625, 0.5, 3.74625 ],
			angle: 0,
		}, { playerLast: true } );
		expect( playerLast.map( ( spawn ) => spawn.id ) ).toEqual( [ 1001, 1002, 1003, 1004, 1005, 0 ] );
		expect( playerLast.map( ( spawn ) => spawn.position ) ).toEqual( front.map( ( spawn ) => spawn.position ) );
		expect( validateSpawnGrid( playerLast ) ).toEqual( { valid: true, errors: [] } );
	} );
} );
