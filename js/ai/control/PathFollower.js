function clamp( value, min, max ) {
	return Math.max( min, Math.min( max, value ) );
}

function moveTowards( current, target, maximumDelta ) {
	if ( target > current ) return Math.min( target, current + maximumDelta );
	return Math.max( target, current - maximumDelta );
}

/**
 * Shared steering horizon used by both the racing-line planner and follower.
 * @param {number} speed
 * @param {any} profile
 */
export function calculatePathLookAhead( speed, profile ) {
	return clamp(
		( 2.1 + speed * 0.29 ) * profile.lookAheadMultiplier,
		1.8,
		10,
	);
}

export class PathFollower {

	constructor() {
		this.lastSteer = 0;
	}

	/**
	 * @param {{
	 *   track: import('../track/TrackNavigationModel.js').TrackNavigationModel,
	 *   vehicle: {position:{x:number,y:number,z:number},forward:{x:number,y:number,z:number},speed:number},
	 *   progress: {s:number,lateralError:number,projection:any},
	 *   targetOffset: number,
	 *   currentOffset?: number,
	 *   profile: import('../config/BotDifficultyProfiles.js').BotDifficultyProfile,
	 *   fixedDeltaSeconds: number,
	 *   lookAhead?: number,
	 * }} context
	 */
	update( context ) {
		const { vehicle, progress, profile } = context;
		const lookAhead = context.lookAhead ?? calculatePathLookAhead( vehicle.speed, profile );
		const target = context.track.sampleAtS( progress.s + lookAhead, context.targetOffset );
		let targetX = target.position.x - vehicle.position.x;
		let targetZ = target.position.z - vehicle.position.z;
		const targetLength = Math.hypot( targetX, targetZ );
		if ( targetLength > 1e-9 ) {
			targetX /= targetLength;
			targetZ /= targetLength;
		}
		const forwardLength = Math.hypot( vehicle.forward.x, vehicle.forward.z );
		const forwardX = forwardLength > 1e-9 ? vehicle.forward.x / forwardLength : 0;
		const forwardZ = forwardLength > 1e-9 ? vehicle.forward.z / forwardLength : 1;
		const crossY = forwardZ * targetX - forwardX * targetZ;
		const dot = forwardX * targetX + forwardZ * targetZ;
		const headingError = Math.atan2( crossY, dot );
		const currentOffset = context.currentOffset ?? context.targetOffset;
		const lateralError = progress.lateralError - currentOffset;
		const curvaturePreview = context.track.sampleAtS( progress.s + lookAhead * 0.45 ).curvature;
		const curvatureFeedForward = - curvaturePreview
			* vehicle.speed
			* profile.curvatureFeedForwardGain
			* profile.steeringGain;
		let desiredSteer = (
			- headingError * ( profile.headingControlGain ?? 1.18 ) * profile.steeringGain
			+ lateralError * profile.lateralControlGain * profile.steeringGain
			+ curvatureFeedForward
		);
		if ( Math.abs( desiredSteer ) < 0.012 ) desiredSteer = 0;
		desiredSteer = clamp( desiredSteer, - 1, 1 );
		const rate = profile.steeringRateLimit * context.fixedDeltaSeconds;
		const steer = moveTowards( this.lastSteer, desiredSteer, rate );
		this.lastSteer = steer;
		return {
			steer,
			desiredSteer,
			headingError,
			lateralError,
			curvatureFeedForward,
			lookAhead,
			target,
		};
	}

	reset() {
		this.lastSteer = 0;
	}

}
