import { deriveBotSeed } from '../ai/config/BotConfig.js';
import { buildTrackNavigation } from '../ai/track/TrackNavigationBuilder.js';
import { loadTrackIndex, loadTrackMapResult } from '../maps/TrackMap.js';
import { createCampaignCalendar, hashCampaignParts } from './CampaignCalendar.js';
import {
	CAMPAIGN_BOT_IDS,
	CAMPAIGN_PLAYER_ID,
	CAMPAIGN_ROUND_COUNT,
	CAMPAIGN_ROUND_STATUSES,
	CAMPAIGN_RULES_VERSION,
	CAMPAIGN_SCHEMA_VERSION,
	CAMPAIGN_SCORING_VERSION,
	CAMPAIGN_ROSTER_VERSION,
	CAMPAIGN_STATUSES,
	CAMPAIGN_TRACK_IDS,
} from './CampaignConstants.js';
import { createCampaignRoster, normalizeCampaignDifficulty, resolveCampaignDifficultyByDriverId } from './CampaignDifficulty.js';
import { createFirstCampaignGrid, createNextCampaignGrid } from './CampaignGrid.js';
import { campaignMedalForResult } from './CampaignMedals.js';
import { scoreCampaignClassification } from './CampaignScoring.js';
import {
	buildCampaignHeadToHead,
	buildCampaignPositionHistory,
	buildCampaignStandings,
} from './CampaignStandings.js';

let fallbackSeedCounter = 0;

function generateCampaignSeed( nowValue ) {
	if ( globalThis.crypto?.getRandomValues ) {
		const values = new Uint32Array( 1 );
		globalThis.crypto.getRandomValues( values );
		return values[ 0 ] | 0;
	}
	fallbackSeedCounter ++;
	return hashCampaignParts( nowValue, fallbackSeedCounter, 'campaign-seed' );
}

export async function validateOfficialCampaignTracks() {
	const index = await loadTrackIndex();
	const indexedIds = new Set( index.map( ( entry ) => entry.id ) );
	for ( const trackId of CAMPAIGN_TRACK_IDS ) {
		if ( ! indexedIds.has( trackId ) ) return { valid: false, error: `Official campaign track "${ trackId }" is missing from maps/index.json.` };
		const result = await loadTrackMapResult( trackId );
		if ( ! result.ok || ! result.map ) return { valid: false, error: `Official campaign track "${ trackId }" is invalid.` };
		const expectedLayout = trackId === 'sprint-straight' ? 'point-to-point' : 'circuit';
		if ( result.map.layout !== expectedLayout ) return { valid: false, error: `Official campaign track "${ trackId }" has the wrong layout.` };
		try {
			buildTrackNavigation( result.map );
		} catch ( error ) {
			return { valid: false, error: `Official campaign track "${ trackId }" has no valid AI navigation: ${ error instanceof Error ? error.message : String( error ) }` };
		}
	}
	return { valid: true, error: null };
}

export class CampaignManager {
	constructor( options ) {
		this.store = options.store;
		this.now = options.now ?? ( () => new Date().toISOString() );
		this.validateTracks = options.validateTracks ?? validateOfficialCampaignTracks;
		this.activeSlotId = null;
		this.lastCompletedArchive = null;
	}

	async createCampaign( slotId, difficultyPreset = 'campaign-default', options = {} ) {
		const existing = this.store.loadSlot( slotId );
		if ( existing.status !== 'empty' ) throw new Error( `Campaign slot ${ slotId } is not empty.` );
		const trackValidation = options.skipTrackValidation ? { valid: true } : await this.validateTracks();
		if ( ! trackValidation.valid ) throw new Error( trackValidation.error ?? 'Official campaign tracks are invalid.' );
		const createdAt = options.createdAt ?? this.now();
		const seed = Number.isInteger( options.seed ) ? options.seed | 0 : generateCampaignSeed( createdAt );
		const preset = normalizeCampaignDifficulty( difficultyPreset );
		const campaignId = `campaign-${ ( seed >>> 0 ).toString( 16 ) }-${ hashCampaignParts( createdAt, slotId ) >>> 0 }`;
		const rounds = createCampaignCalendar( seed );
		rounds[ 0 ].gridOrder = createFirstCampaignGrid( seed );
		for ( const round of rounds ) {
			round.botSeeds = Object.fromEntries( CAMPAIGN_BOT_IDS.map( ( driverId ) => [
				String( driverId ),
				deriveBotSeed( round.seed, driverId, round.trackId ),
			] ) );
		}
		const drivers = createCampaignRoster( preset ).map( ( driver ) => ( { ...driver } ) );
		const campaign = {
			schemaVersion: CAMPAIGN_SCHEMA_VERSION,
			rulesVersion: CAMPAIGN_RULES_VERSION,
			scoringVersion: CAMPAIGN_SCORING_VERSION,
			rosterVersion: CAMPAIGN_ROSTER_VERSION,
			campaignId,
			slotId: Number( slotId ),
			status: CAMPAIGN_STATUSES.ACTIVE,
			createdAt,
			completedAt: null,
			seed,
			difficultyPreset: preset,
			currentRoundIndex: 0,
			playerId: CAMPAIGN_PLAYER_ID,
			drivers,
			rounds,
			standings: buildCampaignStandings( rounds, drivers ),
			medal: null,
		};
		this.activeSlotId = Number( slotId );
		return this.store.saveCampaign( campaign );
	}

	loadCampaign( slotId ) {
		const loaded = this.store.loadSlot( slotId );
		if ( ! loaded.campaign ) return loaded;
		this.activeSlotId = Number( slotId );
		return loaded.campaign;
	}

	deleteCampaign( slotId ) {
		this.store.deleteCampaign( slotId );
		if ( this.activeSlotId === Number( slotId ) ) this.activeSlotId = null;
	}

	startCurrentRound( slotId = this.activeSlotId ) {
		const loaded = this.store.loadSlot( slotId );
		if ( ! loaded.campaign || loaded.campaign.status !== CAMPAIGN_STATUSES.ACTIVE ) throw new Error( 'Active campaign was not found.' );
		const campaign = loaded.campaign;
		const round = campaign.rounds[ campaign.currentRoundIndex ];
		if ( round?.status !== CAMPAIGN_ROUND_STATUSES.AVAILABLE || round.result ) throw new Error( 'Current campaign round is not available.' );
		this.activeSlotId = campaign.slotId;
		return {
			campaignId: campaign.campaignId,
			slotId: campaign.slotId,
			roundIndex: round.index,
			trackId: round.trackId,
			layout: round.layout,
			laps: round.laps,
			roundSeed: round.seed,
			gridOrder: [ ...round.gridOrder ],
			botSeeds: { ...round.botSeeds },
			drivers: campaign.drivers.map( ( driver ) => ( { ...driver } ) ),
			difficultyByDriverId: { ...resolveCampaignDifficultyByDriverId( campaign.difficultyPreset ) },
			difficultyPreset: campaign.difficultyPreset,
		};
	}

	abandonCurrentRun() {
		return this.activeSlotId === null ? null : this.store.loadSlot( this.activeSlotId ).campaign;
	}

	commitRoundResult( result ) {
		const slotId = Number( result.slotId ?? this.activeSlotId );
		const loaded = this.store.loadSlot( slotId );
		if ( ! loaded.campaign ) {
			const archived = this.store.loadArchiveEntry( result.campaignId );
			if ( archived.entry ) return { campaign: archived.entry.campaign, archive: archived.entry, archived: true, idempotent: true };
			throw new Error( 'Campaign save was not found.' );
		}
		const campaign = loaded.campaign;
		if ( result.campaignId !== campaign.campaignId ) throw new Error( 'Campaign result ID does not match the active campaign.' );
		const roundIndex = Number( result.roundIndex );
		const round = campaign.rounds[ roundIndex ];
		if ( ! round || round.trackId !== result.trackId ) throw new Error( 'Campaign round result does not match the calendar.' );
		if ( round.result?.committed ) return { campaign, result: round.result, archive: null, archived: false, idempotent: true };
		if ( roundIndex !== campaign.currentRoundIndex || round.status !== CAMPAIGN_ROUND_STATUSES.AVAILABLE ) {
			throw new Error( 'Campaign round is not available for commit.' );
		}
		const classification = scoreCampaignClassification( result.classification );
		round.result = {
			committed: true,
			committedAt: result.committedAt ?? this.now(),
			trackId: round.trackId,
			laps: round.laps,
			playerVehicleId: String( result.playerVehicleId || 'vehicle-truck-yellow' ),
			classification,
		};
		round.status = CAMPAIGN_ROUND_STATUSES.COMPLETED;
		campaign.standings = buildCampaignStandings( campaign.rounds, campaign.drivers );

		if ( roundIndex < CAMPAIGN_ROUND_COUNT - 1 ) {
			const nextRound = campaign.rounds[ roundIndex + 1 ];
			nextRound.status = CAMPAIGN_ROUND_STATUSES.AVAILABLE;
			nextRound.gridOrder = createNextCampaignGrid( campaign.standings );
			campaign.currentRoundIndex = roundIndex + 1;
			const saved = this.store.saveCampaign( campaign );
			return { campaign: saved, result: saved.rounds[ roundIndex ].result, archive: null, archived: false, idempotent: false };
		}

		campaign.status = CAMPAIGN_STATUSES.COMPLETED_PENDING_ARCHIVE;
		campaign.completedAt = result.committedAt ?? this.now();
		const playerStanding = campaign.standings.find( ( row ) => row.driverId === CAMPAIGN_PLAYER_ID );
		campaign.medal = campaignMedalForResult( playerStanding?.position, campaign.difficultyPreset );
		this.store.saveCampaign( campaign );
		return this.completeAndArchiveCampaign( campaign.slotId );
	}

	completeAndArchiveCampaign( slotId = this.activeSlotId ) {
		const loaded = this.store.loadSlot( slotId );
		if ( ! loaded.campaign ) throw new Error( 'Completed campaign was not found.' );
		const campaign = loaded.campaign;
		if ( campaign.status !== CAMPAIGN_STATUSES.COMPLETED_PENDING_ARCHIVE ) throw new Error( 'Campaign is not ready to archive.' );
		const playerStanding = campaign.standings.find( ( row ) => row.driverId === CAMPAIGN_PLAYER_ID );
		const bestRival = campaign.standings.find( ( row ) => row.driverId !== CAMPAIGN_PLAYER_ID );
		const archiveEntry = {
			schemaVersion: CAMPAIGN_SCHEMA_VERSION,
			campaignId: campaign.campaignId,
			slotId: campaign.slotId,
			status: CAMPAIGN_STATUSES.ARCHIVED,
			createdAt: campaign.createdAt,
			completedAt: campaign.completedAt,
			difficultyPreset: campaign.difficultyPreset,
			medal: campaign.medal,
			finalPosition: playerStanding?.position ?? 6,
			points: playerStanding?.points ?? 0,
			wins: playerStanding?.wins ?? 0,
			bestRivalId: bestRival?.driverId ?? null,
			playerVehicles: campaign.rounds.map( ( round ) => round.result?.playerVehicleId ).filter( Boolean ),
			headToHead: buildCampaignHeadToHead( campaign.rounds ),
			positionHistory: buildCampaignPositionHistory( campaign.rounds, campaign.drivers ),
			finalStandings: campaign.standings.map( ( row ) => ( { ...row } ) ),
			campaign: JSON.parse( JSON.stringify( campaign ) ),
		};
		const archived = this.store.archiveCampaign( campaign, archiveEntry );
		if ( archived.success ) {
			this.lastCompletedArchive = archived.entry;
			this.activeSlotId = null;
			return { campaign, result: campaign.rounds.at( - 1 ).result, archive: archived.entry, archived: true, idempotent: false };
		}
		return { campaign, result: campaign.rounds.at( - 1 ).result, archive: null, archived: false, archiveError: archived.error, idempotent: false };
	}

	retryArchive( slotId = this.activeSlotId ) {
		return this.completeAndArchiveCampaign( slotId );
	}

	getSeasonStandings( slotId = this.activeSlotId ) {
		return this.store.loadSlot( slotId ).campaign?.standings ?? [];
	}

	getArchive() {
		return this.store.getArchive();
	}

	getArchiveEntry( campaignId ) {
		return this.store.loadArchiveEntry( campaignId ).entry;
	}

	deleteArchiveEntry( campaignId ) {
		return this.store.deleteArchiveEntry( campaignId );
	}
}
