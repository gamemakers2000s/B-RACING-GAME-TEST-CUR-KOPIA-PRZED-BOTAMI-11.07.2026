export class CampaignMemoryStorage {
	constructor() {
		this.values = new Map();
		this.failSetContaining = null;
	}

	getItem( key ) {
		return this.values.has( key ) ? this.values.get( key ) : null;
	}

	setItem( key, value ) {
		if ( this.failSetContaining && key.includes( this.failSetContaining ) ) {
			throw new Error( `Simulated storage failure for ${ key }` );
		}
		this.values.set( key, String( value ) );
	}

	removeItem( key ) {
		this.values.delete( key );
	}
}
