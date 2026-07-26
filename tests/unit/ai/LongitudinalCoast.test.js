import { describe, expect, it } from 'vitest';
import { getBotDifficultyProfile } from '../../../js/ai/config/BotDifficultyProfiles.js';
import { resolveBotProfile } from '../../../js/ai/config/BotExperiments.js';
import {
	COAST_REASONS,
	LONGITUDINAL_MODES,
	LongitudinalController,
} from '../../../js/ai/control/LongitudinalController.js';
import {
	estimateCoastDistance,
	SPEED_LIMIT_SOURCES,
} from '../../../js/ai/control/SpeedPlanner.js';

const base = getBotDifficultyProfile( 'expert' );
const coastProfile = resolveBotProfile( 'expert', 'coast-natural', { testMode: true } );

/**
 * @param {Partial<typeof coastProfile>} [overrides]
 */
function profile( overrides = {} ) {
	return { ...coastProfile, ...overrides };
}

/**
 * @param {LongitudinalController} controller
 * @param {object} partial
 */
function step( controller, partial ) {
	return controller.update( {
		currentSpeed: 12,
		targetSpeed: 12,
		profile: profile(),
		fixedDeltaSeconds: 1 / 60,
		speedPlan: {
			limitingDistance: 0,
			limitingSpeed: 12,
			speedLimitSource: SPEED_LIMIT_SOURCES.NONE,
			requiredDeceleration: 0,
			coastDistance: 0,
		},
		...partial,
	} );
}

describe( 'LongitudinalController coast-natural', () => {
	it( 'keeps an unrestricted slow straight in DRIVE with feed-forward throttle', () => {
		const controller = new LongitudinalController();
		let last = null;
		for ( let i = 0; i < 90; i ++ ) {
			last = step( controller, {
				currentSpeed: 10,
				targetSpeed: 10,
				speedPlan: {
					limitingDistance: 0,
					limitingSpeed: 16.2,
					speedLimitSource: SPEED_LIMIT_SOURCES.NONE,
					requiredDeceleration: 0,
					coastDistance: 0,
				},
			} );
		}
		expect( last?.mode ).toBe( LONGITUDINAL_MODES.DRIVE );
		expect( last?.throttle ).toBeGreaterThan( 0.4 );
		expect( last?.brake ).toBe( 0 );
	} );

	it( 'enters COAST before BRAKE when a curve limit is approaching', () => {
		const controller = new LongitudinalController();
		const currentSpeed = 12;
		const limitingSpeed = 9;
		const coastDistance = estimateCoastDistance( currentSpeed, limitingSpeed );
		const limitingDistance = coastDistance + 0.2;
		const requiredDeceleration = (
			currentSpeed * currentSpeed - limitingSpeed * limitingSpeed
		) / ( 2 * limitingDistance );
		expect( requiredDeceleration ).toBeLessThan( 1.6 * currentSpeed );
		const result = step( controller, {
			currentSpeed,
			targetSpeed: 11.9,
			speedPlan: {
				limitingDistance,
				limitingSpeed,
				speedLimitSource: SPEED_LIMIT_SOURCES.CURVE,
				requiredDeceleration,
				coastDistance,
			},
		} );
		expect( result.mode ).toBe( LONGITUDINAL_MODES.COAST );
		expect( result.coastReason ).toBe( COAST_REASONS.CURVE );
		expect( result.throttle ).toBeLessThanOrEqual( 0.05 );
		expect( result.brake ).toBe( 0 );
	} );

	it( 'uses the profile coast time lead without entering early', () => {
		const currentSpeed = 12;
		const limitingSpeed = 9;
		const coastDistance = estimateCoastDistance( currentSpeed, limitingSpeed );
		const limitingDistance = coastDistance + 0.5;
		const speedPlan = {
			limitingDistance,
			limitingSpeed,
			speedLimitSource: SPEED_LIMIT_SOURCES.CURVE,
			requiredDeceleration: 1,
			coastDistance,
		};
		const early = step( new LongitudinalController(), {
			profile: profile( { coastLeadMargin: 0, coastTimeLeadSeconds: 0.12 } ),
			currentSpeed,
			targetSpeed: 11.9,
			speedPlan,
		} );
		const late = step( new LongitudinalController(), {
			profile: profile( { coastLeadMargin: 0, coastTimeLeadSeconds: 0 } ),
			currentSpeed,
			targetSpeed: 11.9,
			speedPlan,
		} );
		expect( early.mode ).toBe( LONGITUDINAL_MODES.COAST );
		expect( late.mode ).toBe( LONGITUDINAL_MODES.DRIVE );
	} );

	it( 'handles a mild limit with COAST only', () => {
		const controller = new LongitudinalController();
		const currentSpeed = 11;
		const limitingSpeed = 9.5;
		const coastDistance = estimateCoastDistance( currentSpeed, limitingSpeed );
		const limitingDistance = coastDistance + 0.2;
		const modes = [];
		for ( let i = 0; i < 12; i ++ ) {
			const result = step( controller, {
				currentSpeed: currentSpeed - i * 0.05,
				targetSpeed: 10.8,
				speedPlan: {
					limitingDistance: Math.max( 0.2, limitingDistance - i * 0.15 ),
					limitingSpeed,
					speedLimitSource: SPEED_LIMIT_SOURCES.TRACK_LIMIT,
					requiredDeceleration: 0.8,
					coastDistance,
				},
			} );
			modes.push( result.mode );
			expect( result.brake ).toBe( 0 );
		}
		expect( modes ).toContain( LONGITUDINAL_MODES.COAST );
		expect( modes ).not.toContain( LONGITUDINAL_MODES.BRAKE );
	} );

	it( 'skips min coast time and brakes for a sudden obstacle', () => {
		const controller = new LongitudinalController();
		step( controller, {
			currentSpeed: 14,
			targetSpeed: 14,
			speedPlan: {
				limitingDistance: 4,
				limitingSpeed: 6,
				speedLimitSource: SPEED_LIMIT_SOURCES.TRAFFIC,
				requiredDeceleration: 1.5,
				coastDistance: estimateCoastDistance( 14, 6 ),
			},
		} );
		const brake = step( controller, {
			currentSpeed: 14,
			targetSpeed: 4,
			speedPlan: {
				limitingDistance: 1.2,
				limitingSpeed: 3,
				speedLimitSource: SPEED_LIMIT_SOURCES.TRAFFIC,
				requiredDeceleration: 70,
				coastDistance: estimateCoastDistance( 14, 3 ),
			},
		} );
		expect( brake.mode ).toBe( LONGITUDINAL_MODES.BRAKE );
		expect( brake.throttle ).toBe( 0 );
		expect( brake.brake ).toBeGreaterThan( 0 );
	} );

	it( 'restores throttle with reaccel hysteresis after a coast', () => {
		const controller = new LongitudinalController();
		const mediumCoast = resolveBotProfile( 'medium', 'coast-natural', { testMode: true } );
		const currentSpeed = 12;
		const limitingSpeed = 8;
		const coastDistance = estimateCoastDistance( currentSpeed, limitingSpeed );
		for ( let i = 0; i < 10; i ++ ) {
			step( controller, {
				profile: mediumCoast,
				currentSpeed: 12 - i * 0.1,
				targetSpeed: 11.9,
				speedPlan: {
					limitingDistance: coastDistance * 0.6,
					limitingSpeed,
					speedLimitSource: SPEED_LIMIT_SOURCES.CURVE,
					requiredDeceleration: 1.2,
					coastDistance,
				},
			} );
		}
		expect( controller.mode ).toBe( LONGITUDINAL_MODES.COAST );
		let restored = null;
		for ( let i = 0; i < 20; i ++ ) {
			restored = step( controller, {
				profile: mediumCoast,
				currentSpeed: 7,
				targetSpeed: 12,
				speedPlan: {
					limitingDistance: 0,
					limitingSpeed: 16,
					speedLimitSource: SPEED_LIMIT_SOURCES.NONE,
					requiredDeceleration: 0,
					coastDistance: 0,
				},
			} );
		}
		expect( restored?.mode ).toBe( LONGITUDINAL_MODES.DRIVE );
		expect( restored?.throttle ).toBeGreaterThan( 0.2 );
	} );

	it( 'never applies throttle and brake together', () => {
		const controller = new LongitudinalController();
		for ( const target of [ 16, 2, 10, 0.1, 12 ] ) {
			const result = step( controller, {
				currentSpeed: 11,
				targetSpeed: target,
				speedPlan: {
					limitingDistance: 5,
					limitingSpeed: Math.min( target, 8 ),
					speedLimitSource: target < 6
						? SPEED_LIMIT_SOURCES.CURVE
						: SPEED_LIMIT_SOURCES.NONE,
					requiredDeceleration: target < 6 ? 20 : 0,
					coastDistance: estimateCoastDistance( 11, Math.min( target, 8 ) ),
				},
			} );
			expect( result.throttle > 0.02 && result.brake > 0.02 ).toBe( false );
		}
	} );

	it( 'disables coast while recovery overrides the profile flag', () => {
		const controller = new LongitudinalController();
		const recovering = profile( { longitudinalCoastEnabled: false } );
		const result = step( controller, {
			profile: recovering,
			currentSpeed: 10,
			targetSpeed: 12,
			speedPlan: {
				limitingDistance: 3,
				limitingSpeed: 7,
				speedLimitSource: SPEED_LIMIT_SOURCES.CURVE,
				requiredDeceleration: 2,
				coastDistance: estimateCoastDistance( 10, 7 ),
			},
		} );
		expect( result.mode ).not.toBe( LONGITUDINAL_MODES.COAST );
		expect( result.throttle ).toBeGreaterThan( 0 );
	} );

	it( 'is deterministic for identical inputs', () => {
		const run = () => {
			const controller = new LongitudinalController();
			const modes = [];
			for ( let i = 0; i < 40; i ++ ) {
				const result = step( controller, {
					currentSpeed: 13 - i * 0.05,
					targetSpeed: 12.5,
					speedPlan: {
						limitingDistance: 8 - i * 0.1,
						limitingSpeed: 8,
						speedLimitSource: SPEED_LIMIT_SOURCES.CURVE,
						requiredDeceleration: 1.4,
						coastDistance: estimateCoastDistance( 13, 8 ),
					},
				} );
				modes.push( `${ result.mode }:${ result.coastTicks }` );
			}
			return modes;
		};
		expect( run() ).toEqual( run() );
		expect( base.longitudinalCoastEnabled ).toBe( false );
		expect( coastProfile.longitudinalCoastEnabled ).toBe( true );
	} );
} );
