export const PREDICTION_HORIZONS = Object.freeze( [ 0.25, 0.5, 0.75, 1, 1.5 ] );

/**
 * Predict along the shared navigation path. This is deliberately kinematic:
 * local planning never runs a second physics simulation.
 * @param {import('../track/TrackNavigationModel.js').TrackNavigationModel} track
 * @param {{trackS:number,speed:number,lateralError:number,headingDot:number,velocity?:any,intendedLateralOffset?:number,laneChangeSeconds?:number}} vehicle
 * @param {number} horizon
 * @param {boolean} [preferIntent]
 */
export function predictOpponentOnTrack( track, vehicle, horizon, preferIntent = false ) {
	const direction = vehicle.headingDot < - 0.2 ? - 1 : 1;
	const distance = direction * Math.max( 0, vehicle.speed ) * horizon;
	const trackPoint = track.sampleAtS( vehicle.trackS );
	const lateralSpeed = vehicle.velocity
		? vehicle.velocity.x * trackPoint.lateral.x
			+ vehicle.velocity.y * trackPoint.lateral.y
			+ vehicle.velocity.z * trackPoint.lateral.z
		: 0;
	const lateralTravel = Math.max( - 1.35, Math.min( 1.35, lateralSpeed * horizon ) );
	let lateralOffset = vehicle.lateralError + lateralTravel;
	if ( preferIntent && Number.isFinite( vehicle.intendedLateralOffset ) ) {
		const duration = Math.max( 0.1, vehicle.laneChangeSeconds ?? 0.9 );
		const raw = Math.max( 0, Math.min( 1, horizon / duration ) );
		const transition = raw * raw * ( 3 - 2 * raw );
		lateralOffset = vehicle.lateralError
			+ ( vehicle.intendedLateralOffset - vehicle.lateralError ) * transition;
	}
	return {
		...track.sampleAtS( vehicle.trackS + distance, lateralOffset ),
		lateralOffset,
	};
}
