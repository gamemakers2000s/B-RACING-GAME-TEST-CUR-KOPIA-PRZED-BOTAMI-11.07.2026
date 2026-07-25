/** @typedef {'trucks' | 'street' | 'formula'} PlayerVehicleFamily */
/** @typedef {{ id: string, label: string, previewSrc: string, family: PlayerVehicleFamily }} PlayerVehicleOption */

/** @type {PlayerVehicleOption[]} */
export const PLAYER_VEHICLES = [
	{ id: 'vehicle-truck-yellow', label: 'Trail Truck Yellow', previewSrc: 'ui/vehicles/vehicle-truck-yellow.webp', family: 'trucks' },
	{ id: 'vehicle-truck-green', label: 'Trail Truck Green', previewSrc: 'ui/vehicles/vehicle-truck-green.webp', family: 'trucks' },
	{ id: 'vehicle-truck-purple', label: 'Trail Truck Purple', previewSrc: 'ui/vehicles/vehicle-truck-purple.webp', family: 'trucks' },
	{ id: 'vehicle-truck-red', label: 'Trail Truck Red', previewSrc: 'ui/vehicles/vehicle-truck-red.webp', family: 'trucks' },
	{ id: 'vehicle-ambulance', label: 'Ambulance', previewSrc: 'ui/vehicles/vehicle-ambulance.webp', family: 'street' },
	{ id: 'vehicle-delivery', label: 'Delivery Van', previewSrc: 'ui/vehicles/vehicle-delivery.webp', family: 'street' },
	{ id: 'vehicle-delivery-flat', label: 'Delivery Flatbed', previewSrc: 'ui/vehicles/vehicle-delivery-flat.webp', family: 'street' },
	{ id: 'vehicle-firetruck', label: 'Fire Truck', previewSrc: 'ui/vehicles/vehicle-firetruck.webp', family: 'street' },
	{ id: 'vehicle-garbage-truck', label: 'Garbage Truck', previewSrc: 'ui/vehicles/vehicle-garbage-truck.webp', family: 'street' },
	{ id: 'vehicle-hatchback-sports', label: 'Sports Hatchback', previewSrc: 'ui/vehicles/vehicle-hatchback-sports.webp', family: 'street' },
	{ id: 'vehicle-kart-oobi', label: 'Kart Oobi', previewSrc: 'ui/vehicles/vehicle-kart-oobi.webp', family: 'street' },
	{ id: 'vehicle-kart-oodi', label: 'Kart Oodi', previewSrc: 'ui/vehicles/vehicle-kart-oodi.webp', family: 'street' },
	{ id: 'vehicle-kart-ooli', label: 'Kart Ooli', previewSrc: 'ui/vehicles/vehicle-kart-ooli.webp', family: 'street' },
	{ id: 'vehicle-kart-oopi', label: 'Kart Oopi', previewSrc: 'ui/vehicles/vehicle-kart-oopi.webp', family: 'street' },
	{ id: 'vehicle-kart-oozi', label: 'Kart Oozi', previewSrc: 'ui/vehicles/vehicle-kart-oozi.webp', family: 'street' },
	{ id: 'vehicle-police', label: 'Police', previewSrc: 'ui/vehicles/vehicle-police.webp', family: 'street' },
	{ id: 'vehicle-race', label: 'Race Car', previewSrc: 'ui/vehicles/vehicle-race.webp', family: 'street' },
	{ id: 'vehicle-race-future', label: 'Future Racer', previewSrc: 'ui/vehicles/vehicle-race-future.webp', family: 'street' },
	{ id: 'vehicle-sedan', label: 'Sedan', previewSrc: 'ui/vehicles/vehicle-sedan.webp', family: 'street' },
	{ id: 'vehicle-sedan-sports', label: 'Sports Sedan', previewSrc: 'ui/vehicles/vehicle-sedan-sports.webp', family: 'street' },
	{ id: 'vehicle-suv', label: 'SUV', previewSrc: 'ui/vehicles/vehicle-suv.webp', family: 'street' },
	{ id: 'vehicle-suv-luxury', label: 'Luxury SUV', previewSrc: 'ui/vehicles/vehicle-suv-luxury.webp', family: 'street' },
	{ id: 'vehicle-taxi', label: 'Taxi', previewSrc: 'ui/vehicles/vehicle-taxi.webp', family: 'street' },
	{ id: 'vehicle-tractor', label: 'Tractor', previewSrc: 'ui/vehicles/vehicle-tractor.webp', family: 'street' },
	{ id: 'vehicle-tractor-police', label: 'Police Tractor', previewSrc: 'ui/vehicles/vehicle-tractor-police.webp', family: 'street' },
	{ id: 'vehicle-tractor-shovel', label: 'Shovel Tractor', previewSrc: 'ui/vehicles/vehicle-tractor-shovel.webp', family: 'street' },
	{ id: 'vehicle-truck', label: 'Cargo Truck', previewSrc: 'ui/vehicles/vehicle-truck.webp', family: 'street' },
	{ id: 'vehicle-truck-flat', label: 'Flatbed Truck', previewSrc: 'ui/vehicles/vehicle-truck-flat.webp', family: 'street' },
	{ id: 'vehicle-van', label: 'Van', previewSrc: 'ui/vehicles/vehicle-van.webp', family: 'street' },
	{ id: 'vehicle-f1-red', label: 'Formula Red', previewSrc: 'ui/vehicles/vehicle-f1-red.webp', family: 'formula' },
	{ id: 'vehicle-f1-yellow', label: 'Formula Yellow', previewSrc: 'ui/vehicles/vehicle-f1-yellow.webp', family: 'formula' },
	{ id: 'vehicle-f1-green', label: 'Formula Green', previewSrc: 'ui/vehicles/vehicle-f1-green.webp', family: 'formula' },
	{ id: 'vehicle-f1-purple', label: 'Formula Purple', previewSrc: 'ui/vehicles/vehicle-f1-purple.webp', family: 'formula' },
	{ id: 'vehicle-f1-blue', label: 'Formula Blue', previewSrc: 'ui/vehicles/vehicle-f1-blue.webp', family: 'formula' },
];

export const DEFAULT_PLAYER_VEHICLE = 'vehicle-truck-yellow';

const VEHICLE_IDS = new Set( PLAYER_VEHICLES.map( ( v ) => v.id ) );

/**
 * @param {PlayerVehicleFamily} family
 * @returns {PlayerVehicleOption[]}
 */
export function vehiclesInFamily( family ) {
	return PLAYER_VEHICLES.filter( ( vehicle ) => vehicle.family === family );
}

/**
 * @param {unknown} raw
 * @returns {string}
 */
export function normalizePlayerVehicle( raw ) {
	if ( typeof raw === 'string' && VEHICLE_IDS.has( raw ) ) return raw;
	return DEFAULT_PLAYER_VEHICLE;
}
