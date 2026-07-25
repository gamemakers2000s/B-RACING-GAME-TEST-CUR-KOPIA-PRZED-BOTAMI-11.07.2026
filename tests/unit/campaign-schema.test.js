import { describe, expect, it } from 'vitest';
import { CampaignManager } from '../../js/campaign/CampaignManager.js';
import { CampaignStore } from '../../js/campaign/CampaignStore.js';
import { parseCampaignJson, validateCampaignSave } from '../../js/campaign/CampaignSchema.js';
import { CampaignMemoryStorage } from '../helpers/CampaignMemoryStorage.js';

async function createSave() {
	const storage = new CampaignMemoryStorage();
	const store = new CampaignStore( { storage, namespace: 'racing.test.' } );
	const manager = new CampaignManager( {
		store,
		now: () => '2026-07-25T12:00:00.000Z',
		validateTracks: async () => ( { valid: true } ),
	} );
	return manager.createCampaign( 1, 'campaign-default', { seed: 123 } );
}

describe( 'CampaignSchema', () => {
	it( 'accepts a complete v1 active save', async () => {
		const campaign = await createSave();
		expect( validateCampaignSave( campaign ) ).toMatchObject( { valid: true, error: null } );
	} );

	it( 'fails closed for corrupted JSON and unsupported versions', async () => {
		expect( parseCampaignJson( '{broken' ).valid ).toBe( false );
		const campaign = await createSave();
		expect( validateCampaignSave( { ...campaign, schemaVersion: 99 } ).valid ).toBe( false );
	} );

	it( 'rejects a calendar with an unknown track or duplicated driver', async () => {
		const campaign = await createSave();
		const badTrack = structuredClone( campaign );
		badTrack.rounds[ 2 ].trackId = 'custom-track';
		expect( validateCampaignSave( badTrack ).valid ).toBe( false );
		const badRoster = structuredClone( campaign );
		badRoster.drivers[ 5 ].id = 1004;
		expect( validateCampaignSave( badRoster ).valid ).toBe( false );
	} );
} );
