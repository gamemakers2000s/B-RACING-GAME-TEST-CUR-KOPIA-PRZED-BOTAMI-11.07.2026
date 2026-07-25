import { CAMPAIGN_SLOT_COUNT } from './CampaignConstants.js';
import {
	isCampaignSlotId,
	parseCampaignJson,
	validateCampaignArchiveEntry,
	validateCampaignSave,
} from './CampaignSchema.js';

export class CampaignStore {
	constructor( options = {} ) {
		this.storage = options.storage ?? null;
		this.namespace = options.namespace ?? options.runtime?.storageNamespace ?? 'racing.';
	}

	key( suffix ) {
		return `${ this.namespace }campaign.${ suffix }`;
	}

	slotKey( slotId ) {
		if ( ! isCampaignSlotId( slotId ) ) throw new RangeError( 'Campaign slot must be 1, 2 or 3.' );
		return this.key( `slot.${ Number( slotId ) }` );
	}

	archiveKey( campaignId ) {
		return this.key( `archive.${ String( campaignId ) }` );
	}

	loadSlot( slotId ) {
		const id = Number( slotId );
		let raw;
		try {
			raw = this.storage?.getItem( this.slotKey( id ) ) ?? null;
		} catch ( error ) {
			return { slotId: id, status: 'corrupted', campaign: null, error: error instanceof Error ? error.message : String( error ) };
		}
		if ( raw === null ) return { slotId: id, status: 'empty', campaign: null, error: null };
		const parsed = parseCampaignJson( raw, ( value ) => validateCampaignSave( value, { slotId: id } ) );
		if ( ! parsed.valid ) return { slotId: id, status: 'corrupted', campaign: null, error: parsed.error };
		return { slotId: id, status: parsed.value.status, campaign: parsed.value, error: null };
	}

	getSlots() {
		return Array.from( { length: CAMPAIGN_SLOT_COUNT }, ( _, index ) => this.loadSlot( index + 1 ) );
	}

	saveCampaign( campaign ) {
		const validation = validateCampaignSave( campaign );
		if ( ! validation.valid ) throw new Error( validation.error );
		if ( ! this.storage ) throw new Error( 'Campaign storage is unavailable.' );
		this.storage.setItem( this.slotKey( campaign.slotId ), JSON.stringify( validation.value ) );
		const readBack = this.loadSlot( campaign.slotId );
		if ( ! readBack.campaign || readBack.campaign.campaignId !== campaign.campaignId ) {
			throw new Error( 'Campaign save verification failed.' );
		}
		return readBack.campaign;
	}

	deleteCampaign( slotId ) {
		this.storage?.removeItem( this.slotKey( slotId ) );
	}

	loadArchiveEntry( campaignId ) {
		let raw;
		try {
			raw = this.storage?.getItem( this.archiveKey( campaignId ) ) ?? null;
		} catch ( error ) {
			return { valid: false, entry: null, error: error instanceof Error ? error.message : String( error ) };
		}
		if ( raw === null ) return { valid: true, entry: null, error: null };
		const parsed = parseCampaignJson( raw, validateCampaignArchiveEntry );
		return parsed.valid
			? { valid: true, entry: parsed.value, error: null }
			: { valid: false, entry: null, error: parsed.error };
	}

	_loadArchiveIds() {
		try {
			const raw = this.storage?.getItem( this.key( 'archive.index' ) );
			if ( raw === null ) return [];
			const ids = JSON.parse( raw );
			return Array.isArray( ids ) ? [ ...new Set( ids.filter( ( id ) => typeof id === 'string' ) ) ] : [];
		} catch {
			return [];
		}
	}

	getArchive() {
		return this._loadArchiveIds()
			.map( ( campaignId ) => this.loadArchiveEntry( campaignId ).entry )
			.filter( Boolean )
			.sort( ( a, b ) => String( b.completedAt ).localeCompare( String( a.completedAt ) ) );
	}

	archiveCampaign( campaign, archiveEntry ) {
		const campaignValidation = validateCampaignSave( campaign );
		const archiveValidation = validateCampaignArchiveEntry( archiveEntry );
		if ( ! campaignValidation.valid ) return { success: false, error: campaignValidation.error, entry: null };
		if ( ! archiveValidation.valid ) return { success: false, error: archiveValidation.error, entry: null };
		if ( ! this.storage ) return { success: false, error: 'Campaign storage is unavailable.', entry: null };
		try {
			this.storage.setItem( this.archiveKey( campaign.campaignId ), JSON.stringify( archiveValidation.value ) );
			const ids = this._loadArchiveIds();
			if ( ! ids.includes( campaign.campaignId ) ) ids.push( campaign.campaignId );
			this.storage.setItem( this.key( 'archive.index' ), JSON.stringify( ids ) );
			const verified = this.loadArchiveEntry( campaign.campaignId );
			if ( ! verified.valid || ! verified.entry ) throw new Error( verified.error ?? 'Campaign archive verification failed.' );
			this.storage.removeItem( this.slotKey( campaign.slotId ) );
			return { success: true, error: null, entry: verified.entry };
		} catch ( error ) {
			return { success: false, error: error instanceof Error ? error.message : String( error ), entry: null };
		}
	}

	deleteArchiveEntry( campaignId ) {
		if ( ! this.storage ) return false;
		try {
			this.storage.removeItem( this.archiveKey( campaignId ) );
			const ids = this._loadArchiveIds().filter( ( id ) => id !== campaignId );
			this.storage.setItem( this.key( 'archive.index' ), JSON.stringify( ids ) );
			return true;
		} catch {
			return false;
		}
	}

	clearAll() {
		for ( let slotId = 1; slotId <= CAMPAIGN_SLOT_COUNT; slotId ++ ) this.deleteCampaign( slotId );
		for ( const id of this._loadArchiveIds() ) this.storage?.removeItem( this.archiveKey( id ) );
		this.storage?.removeItem( this.key( 'archive.index' ) );
	}
}
