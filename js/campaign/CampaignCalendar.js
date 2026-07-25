import { CAMPAIGN_ROUND_STATUSES } from './CampaignConstants.js';

function feedHash( hash, value ) {
	let next = hash >>> 0;
	const text = String( value );
	for ( let index = 0; index < text.length; index ++ ) {
		next ^= text.charCodeAt( index );
		next = Math.imul( next, 16777619 ) >>> 0;
	}
	return next >>> 0;
}

export function hashCampaignParts( ...parts ) {
	let hash = 2166136261 >>> 0;
	for ( const part of parts ) hash = feedHash( hash, part );
	return hash | 0;
}

export function deterministicShuffle( values, seed ) {
	const result = [ ...values ];
	let state = Number( seed ) >>> 0;
	for ( let index = result.length - 1; index > 0; index -- ) {
		state += 0x6D2B79F5;
		let t = state;
		t = Math.imul( t ^ ( t >>> 15 ), t | 1 );
		t ^= t + Math.imul( t ^ ( t >>> 7 ), t | 61 );
		const random = ( ( t ^ ( t >>> 14 ) ) >>> 0 ) / 4294967296;
		const swap = Math.floor( random * ( index + 1 ) );
		[ result[ index ], result[ swap ] ] = [ result[ swap ], result[ index ] ];
	}
	return result;
}

export function deriveCampaignRoundSeed( campaignSeed, roundIndex, trackId ) {
	return hashCampaignParts( campaignSeed | 0, roundIndex | 0, trackId );
}

export function createCampaignCalendar( campaignSeed ) {
	const middle = deterministicShuffle( [ 'default', 'default1' ], campaignSeed | 0 );
	const definitions = [
		{ trackId: 'sprint-straight', trackName: 'Sprint Straight', layout: 'point-to-point', laps: 1 },
		{ trackId: middle[ 0 ], trackName: middle[ 0 ] === 'default' ? 'Default' : 'Default1', layout: 'circuit', laps: 3 },
		{ trackId: middle[ 1 ], trackName: middle[ 1 ] === 'default' ? 'Default' : 'Default1', layout: 'circuit', laps: 3 },
		{ trackId: 'default2', trackName: 'Default2', layout: 'circuit', laps: 5 },
	];
	return definitions.map( ( round, index ) => ( {
		index,
		...round,
		seed: deriveCampaignRoundSeed( campaignSeed, index, round.trackId ),
		status: index === 0 ? CAMPAIGN_ROUND_STATUSES.AVAILABLE : CAMPAIGN_ROUND_STATUSES.LOCKED,
		gridOrder: null,
		botSeeds: null,
		result: null,
	} ) );
}
