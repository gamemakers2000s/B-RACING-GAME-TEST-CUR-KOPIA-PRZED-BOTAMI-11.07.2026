import { BOT_HASH_VERSION } from '../config/BotConstants.js';

function feedByte( hash, value ) {
	hash ^= value & 0xff;
	return Math.imul( hash, 16777619 ) >>> 0;
}

function feedInt( hash, value ) {
	let next = hash;
	const integer = value | 0;
	next = feedByte( next, integer );
	next = feedByte( next, integer >>> 8 );
	next = feedByte( next, integer >>> 16 );
	next = feedByte( next, integer >>> 24 );
	return next;
}

function feedString( hash, text ) {
	let next = hash;
	const value = String( text );
	for ( let i = 0; i < value.length; i ++ ) {
		const code = value.charCodeAt( i );
		next = feedByte( next, code );
		next = feedByte( next, code >>> 8 );
	}
	return next;
}

/**
 * @param {number} value
 * @param {number} quantum
 */
export function quantizeBotStateNumber( value, quantum ) {
	if ( ! Number.isFinite( value ) ) throw new TypeError( `Non-finite bot state value: ${ value }` );
	return Math.round( value / quantum );
}

export class BotStateHasher {

	constructor() {
		this.series = [];
		this.current = '00000000';
	}

	/**
	 * @param {number} tick
	 * @param {Array<{state:any,vehicle:any,input:any}>} records
	 */
	update( tick, records ) {
		let hash = 2166136261 >>> 0;
		hash = feedInt( hash, BOT_HASH_VERSION );
		hash = feedInt( hash, tick );
		const sorted = [ ...records ].sort( ( a, b ) => a.state.botId - b.state.botId );
		for ( const record of sorted ) {
			const { state, vehicle, input } = record;
			hash = feedInt( hash, state.botId );
			hash = feedInt( hash, quantizeBotStateNumber( vehicle.position.x, 1e-4 ) );
			hash = feedInt( hash, quantizeBotStateNumber( vehicle.position.y, 1e-4 ) );
			hash = feedInt( hash, quantizeBotStateNumber( vehicle.position.z, 1e-4 ) );
			hash = feedInt( hash, quantizeBotStateNumber( vehicle.velocity.x, 1e-4 ) );
			hash = feedInt( hash, quantizeBotStateNumber( vehicle.velocity.z, 1e-4 ) );
			hash = feedInt( hash, quantizeBotStateNumber( state.progress, 1e-5 ) );
			hash = feedInt( hash, state.pathCursor );
			hash = feedString( hash, state.tacticalState );
			hash = feedString( hash, state.recoveryState );
			hash = feedString( hash, state.racingLinePhase ?? 'NONE' );
			hash = feedInt( hash, quantizeBotStateNumber( state.plannedRacingOffset ?? 0, 1e-5 ) );
			hash = feedInt( hash, state.cornerId ?? - 1 );
			hash = feedString( hash, state.cornerPhase ?? 'NONE' );
			hash = feedInt( hash, state.cornerApexIndex ?? - 1 );
			hash = feedInt( hash, quantizeBotStateNumber( state.offsetTrackingError ?? 0, 1e-5 ) );
			hash = feedInt( hash, quantizeBotStateNumber( state.committedPassOffset ?? 0, 1e-5 ) );
			hash = feedInt( hash, state.passCorridorCommitted ? 1 : 0 );
			hash = feedString( hash, state.pressureFallbackReason ?? 'NONE' );
			hash = feedString( hash, state.pressurePhase ?? 'NONE' );
			hash = feedInt( hash, state.pressureTargetId ?? - 1 );
			hash = feedString( hash, state.pressureAbortReason ?? 'NONE' );
			hash = feedInt( hash, quantizeBotStateNumber( input.throttle, 1e-5 ) );
			hash = feedInt( hash, quantizeBotStateNumber( input.brake, 1e-5 ) );
			hash = feedInt( hash, quantizeBotStateNumber( input.steer, 1e-5 ) );
		}
		this.current = hash.toString( 16 ).padStart( 8, '0' );
		if ( tick % 30 === 0 ) {
			this.series.push( { tick, hash: this.current } );
			if ( this.series.length > 2048 ) this.series.shift();
		}
		return this.current;
	}

	reset() {
		this.series = [];
		this.current = '00000000';
	}

}
