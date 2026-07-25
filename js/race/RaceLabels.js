import { PLAYER_VEHICLE_ID, BOT_ID_BASE } from '../ai/config/BotConstants.js';

export const PLAYER_RACE_LABEL = 'YOU';

/**
 * @param {number} vehicleId
 * @param {((vehicleId: number) => string | null | undefined) | null} [labelResolver]
 * @returns {string}
 */
export function labelForVehicleId( vehicleId, labelResolver = null ) {
	const id = Number( vehicleId );
	const resolved = labelResolver?.( id );
	if ( typeof resolved === 'string' && resolved.length > 0 ) return resolved;
	if ( id === PLAYER_VEHICLE_ID ) return PLAYER_RACE_LABEL;
	if ( Number.isFinite( id ) && id >= BOT_ID_BASE ) {
		return `Bot ${ id - BOT_ID_BASE + 1 }`;
	}
	return `Car ${ id }`;
}

/**
 * @param {Iterable<number> | number[]} vehicleIds
 * @param {((vehicleId: number) => string | null | undefined) | null} [labelResolver]
 * @returns {Map<number, string>}
 */
export function buildRaceLabelMap( vehicleIds, labelResolver = null ) {
	/** @type {Map<number, string>} */
	const map = new Map();
	for ( const id of vehicleIds ) {
		map.set( id, labelForVehicleId( id, labelResolver ) );
	}
	return map;
}