import { describe, expect, it } from 'vitest';
import { CampaignManager } from '../../js/campaign/CampaignManager.js';
import { CampaignStore } from '../../js/campaign/CampaignStore.js';
import { CampaignMemoryStorage } from '../helpers/CampaignMemoryStorage.js';

function setup( namespace = 'racing.test.' ) {
	const storage = new CampaignMemoryStorage();
	const store = new CampaignStore( { storage, namespace } );
	const manager = new CampaignManager( {
		store,
		now: () => '2026-07-25T12:00:00.000Z',
		validateTracks: async () => ( { valid: true } ),
	} );
	return { storage, store, manager };
}

describe( 'CampaignStore', () => {
	it( 'exposes exactly three slots and isolates the test namespace', async () => {
		const { storage, store, manager } = setup();
		expect( store.getSlots() ).toHaveLength( 3 );
		await manager.createCampaign( 2, 'medium', { seed: 44 } );
		expect( storage.values.has( 'racing.test.campaign.slot.2' ) ).toBe( true );
		expect( storage.values.has( 'racing.campaign.slot.2' ) ).toBe( false );
	} );

	it( 'loads a valid save and marks corrupted data fail-closed', async () => {
		const { storage, store, manager } = setup();
		const campaign = await manager.createCampaign( 1, 'easy', { seed: 55 } );
		expect( store.loadSlot( 1 ).campaign?.campaignId ).toBe( campaign.campaignId );
		storage.setItem( 'racing.test.campaign.slot.1', '{broken' );
		expect( store.loadSlot( 1 ) ).toMatchObject( { status: 'corrupted', campaign: null } );
	} );
} );
