function clamp( value, min, max ) {
	return Math.max( min, Math.min( max, value ) );
}

/**
 * @param {{
 *   input: {throttle:number,brake:number,steer:number},
 *   velocity: {x:number,y:number,z:number},
 *   forward: {x:number,y:number,z:number},
 *   lateral: {x:number,y:number,z:number},
 *   headingError: number,
 *   angularSpeed: number,
 *   profile?: {
 *     stabilitySlipThreshold?:number,
 *     stabilityYawThreshold?:number,
 *     stabilityHeadingThreshold?:number,
 *   },
 * }} context
 */
export function stabilizeBotInput( context ) {
	const lateralVelocity = (
		context.velocity.x * context.lateral.x
		+ context.velocity.y * context.lateral.y
		+ context.velocity.z * context.lateral.z
	);
	const slip = Math.abs( lateralVelocity );
	const yaw = Math.abs( context.angularSpeed );
	const heading = Math.abs( context.headingError );
	const slipThreshold = context.profile?.stabilitySlipThreshold ?? 2.1;
	const yawThreshold = context.profile?.stabilityYawThreshold ?? 2.3;
	const headingThreshold = context.profile?.stabilityHeadingThreshold ?? 1;
	const instability = Math.max(
		clamp( ( slip - slipThreshold ) / 5, 0, 1 ),
		clamp( ( yaw - yawThreshold ) / 3, 0, 1 ),
		clamp( ( heading - headingThreshold ) / 1.2, 0, 1 ),
	);
	if ( instability <= 0 ) {
		return {
			...context.input,
			instability: 0,
			lateralVelocity,
			forceCoast: false,
			forceBrake: false,
		};
	}
	let throttle = context.input.throttle * ( 1 - instability * 0.78 );
	const steer = context.input.steer * ( 1 - instability * 0.46 );
	const forceBrake = instability > 0.72;
	const brake = Math.max( context.input.brake, forceBrake ? 0.16 * instability : 0 );
	if ( brake > 0.02 || forceBrake ) throttle = 0;
	// Planned lift-and-coast owns COAST mode; stability only trims / brakes so it
	// does not inject short coast pulses that fail episode gates.
	return {
		throttle,
		brake,
		steer,
		instability,
		lateralVelocity,
		forceCoast: false,
		forceBrake,
	};
}
