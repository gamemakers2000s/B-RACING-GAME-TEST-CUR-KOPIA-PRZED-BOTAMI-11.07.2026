import { describe, expect, it } from 'vitest';
import { CampaignManager } from '../../js/campaign/CampaignManager.js';
import { CampaignStore } from '../../js/campaign/CampaignStore.js';
import { CampaignMemoryStorage } from '../helpers/CampaignMemoryStorage.js';

const ORDER = [ 0, 1001, 1002, 1003, 1004, 1005 ];

function classification( order = ORDER ) {
	return order.map( ( driverId, index ) => ( {
		driverId,
		position: index + 1,
		finishStatus: index < 4 ? 'finished' : 'classified',
		distance: 100 - index,
	} ) );
}

function setup() {
	const storage = new CampaignMemoryStorage();
	const store = new CampaignStore( { storage, namespace: 'racing.test.' } );
	let tick = 0;
	const manager = new CampaignManager( {
		store,
		now: () => `2026-07-25T12:00:0${ tick ++ }.000Z`,
		validateTracks: async () => ( { valid: true } ),
	} );
	return { storage, store, manager };
}

function commitCurrent( manager, campaign, vehicleId = 'vehicle-truck-yellow' ) {
	const round = campaign.rounds[ campaign.currentRoundIndex ];
	return manager.commitRoundResult( {
		campaignId: campaign.campaignId,
		slotId: campaign.slotId,
		roundIndex: round.index,
		trackId: round.trackId,
		playerVehicleId: vehicleId,
		classification: classification(),
	} );
}

describe( 'CampaignManager', () => {
	it( 'creates a deterministic four-round season with a locked difficulty and round-one grid', async () => {
		const { manager } = setup();
		const campaign = await manager.createCampaign( 1, 'campaign-default', { seed: 1234 } );
		expect( campaign.rounds ).toHaveLength( 4 );
		expect( campaign.rounds[ 0 ].gridOrder.at( - 1 ) ).toBe( 0 );
		expect( campaign.drivers.find( ( driver ) => driver.id === 1001 )?.difficulty ).toBe( 'expert' );
		expect( manager.startCurrentRound().roundSeed ).toBe( campaign.rounds[ 0 ].seed );
	} );

	it( 'commits each round once and persists a reverse grid for the next round', async () => {
		const { manager, store } = setup();
		const campaign = await manager.createCampaign( 1, 'hard', { seed: 222 } );
		const first = commitCurrent( manager, campaign );
		expect( first.campaign.currentRoundIndex ).toBe( 1 );
		expect( first.campaign.rounds[ 1 ].gridOrder ).toEqual( [ 1005, 1004, 1003, 1002, 1001, 0 ] );
		const duplicate = manager.commitRoundResult( {
			campaignId: campaign.campaignId,
			slotId: 1,
			roundIndex: 0,
			trackId: campaign.rounds[ 0 ].trackId,
			playerVehicleId: 'vehicle-f1-red',
			classification: classification( [ 1005, 1004, 1003, 1002, 1001, 0 ] ),
		} );
		expect( duplicate.idempotent ).toBe( true );
		expect( store.loadSlot( 1 ).campaign?.rounds[ 0 ].result.playerVehicleId ).toBe( 'vehicle-truck-yellow' );
	} );

	it( 'archives a completed season, frees the slot, and remains idempotent', async () => {
		const { manager, store } = setup();
		let campaign = await manager.createCampaign( 3, 'expert', { seed: 333 } );
		let completion;
		for ( let roundIndex = 0; roundIndex < 4; roundIndex ++ ) {
			completion = commitCurrent( manager, campaign, `vehicle-${ roundIndex }` );
			campaign = completion.campaign;
		}
		expect( completion.archived ).toBe( true );
		expect( completion.archive.medal ).toBe( 'Author' );
		expect( store.loadSlot( 3 ).status ).toBe( 'empty' );
		expect( store.getArchive() ).toHaveLength( 1 );
		const retry = manager.commitRoundResult( {
			campaignId: campaign.campaignId,
			slotId: 3,
			roundIndex: 3,
			trackId: campaign.rounds[ 3 ].trackId,
			classification: classification(),
		} );
		expect( retry ).toMatchObject( { archived: true, idempotent: true } );
		expect( store.getArchive() ).toHaveLength( 1 );
	} );

	it( 'keeps completed-pending-archive when archive writing fails', async () => {
		const { manager, storage, store } = setup();
		let campaign = await manager.createCampaign( 2, 'medium', { seed: 444 } );
		for ( let roundIndex = 0; roundIndex < 3; roundIndex ++ ) {
			campaign = commitCurrent( manager, campaign ).campaign;
		}
		storage.failSetContaining = 'archive.';
		const completion = commitCurrent( manager, campaign );
		expect( completion.archived ).toBe( false );
		expect( completion.archiveError ).toContain( 'Simulated storage failure' );
		expect( store.loadSlot( 2 ).status ).toBe( 'completed-pending-archive' );
		storage.failSetContaining = null;
		const retried = manager.retryArchive( 2 );
		expect( retried.archived ).toBe( true );
		expect( store.loadSlot( 2 ).status ).toBe( 'empty' );
		expect( store.getArchive() ).toHaveLength( 1 );
	} );
} );
