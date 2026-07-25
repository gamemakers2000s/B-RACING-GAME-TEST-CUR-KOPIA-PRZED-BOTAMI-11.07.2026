import { describe, expect, it } from 'vitest';
import { parseRuntimeMode, shouldShowLobbyAtBoot } from '../../js/app/RuntimeMode.js';
import { buildCampaignRoundHref, resolveCampaignRuntime } from '../../js/campaign/CampaignRuntime.js';
import { CampaignManager } from '../../js/campaign/CampaignManager.js';
import { CampaignStore } from '../../js/campaign/CampaignStore.js';
import { CampaignMemoryStorage } from '../helpers/CampaignMemoryStorage.js';

const env = /** @type {ImportMetaEnv} */ ( { DEV: false, PROD: true } );

async function savedCampaign() {
	const storage = new CampaignMemoryStorage();
	const store = new CampaignStore( { storage, namespace: 'racing.test.' } );
	const manager = new CampaignManager( { store, now: () => '2026-07-25T12:00:00.000Z' } );
	const campaign = await manager.createCampaign( 1, 'campaign-default', {
		seed: 2468,
		createdAt: '2026-07-25T12:00:00.000Z',
		skipTrackValidation: true,
	} );
	return { storage, campaign };
}

describe( 'CampaignRuntime', () => {
	it( 'accepts exactly the current saved round and forces its deterministic race setup', async () => {
		const { storage, campaign } = await savedCampaign();
		const parsed = parseRuntimeMode( new URLSearchParams(
			`test=1&campaignSlot=1&campaignId=${ campaign.campaignId }&campaignRound=0&track=wrong&opponents=1`,
		), env );
		const runtime = resolveCampaignRuntime( parsed, /** @type {any} */ ( storage ) );
		expect( runtime.campaignError ).toBeNull();
		expect( runtime.campaignContext?.campaignId ).toBe( campaign.campaignId );
		expect( runtime.track ).toBe( 'sprint-straight' );
		expect( runtime.trackLayout ).toBe( 'point-to-point' );
		expect( runtime.raceLaps ).toBe( 1 );
		expect( runtime.opponents ).toBe( 5 );
		expect( runtime.botConfig.gridOrder ).toEqual( campaign.rounds[ 0 ].gridOrder );
		expect( runtime.botConfig.seedByBotId ).toEqual( campaign.rounds[ 0 ].botSeeds );
		expect( shouldShowLobbyAtBoot( runtime ) ).toBe( false );
	} );

	it( 'rejects stale and incomplete links fail-closed to the campaign hub', async () => {
		const { storage, campaign } = await savedCampaign();
		const stale = resolveCampaignRuntime( parseRuntimeMode( new URLSearchParams(
			`test=1&campaignSlot=1&campaignId=${ campaign.campaignId }&campaignRound=1`,
		), env ), /** @type {any} */ ( storage ) );
		expect( stale.campaignContext ).toBeNull();
		expect( stale.campaignBootTarget ).toBe( 'hub' );
		expect( stale.campaignError ).toMatch( /stale/i );
		expect( shouldShowLobbyAtBoot( stale ) ).toBe( true );

		const incomplete = resolveCampaignRuntime( parseRuntimeMode(
			new URLSearchParams( 'test=1&campaignSlot=1' ), env,
		), /** @type {any} */ ( storage ) );
		expect( incomplete.campaignBootTarget ).toBe( 'hub' );
		expect( incomplete.campaignError ).toMatch( /invalid/i );
	} );

	it( 'builds a canonical round link without legacy race overrides', () => {
		const href = buildCampaignRoundHref( {
			slotId: 2,
			campaignId: 'campaign-example',
			roundIndex: 3,
		}, { pathname: '/index.html', search: '?debug=1&track=old&map=legacy&opponents=1&laps=9' } );
		expect( href ).toBe( '/index.html?debug=1&campaignSlot=2&campaignId=campaign-example&campaignRound=3' );
	} );
} );
