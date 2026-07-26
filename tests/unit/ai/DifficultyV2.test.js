import { describe, expect, it } from 'vitest';
import { TRACK_CELLS } from '../../../js/Track.js';
import {
	BOT_BUILD_VERSION,
	BOT_BENCHMARK_REPORT_VERSION,
	BOT_HASH_VERSION,
	VEHICLE_COLLISION_RADIUS,
} from '../../../js/ai/config/BotConstants.js';
import { getBotDifficultyProfile } from '../../../js/ai/config/BotDifficultyProfiles.js';
import {
	DIFFICULTY_V2_SOURCE_BY_LEVEL,
	normalizeBotExperiment,
	resolveBotProfile,
} from '../../../js/ai/config/BotExperiments.js';
import { RacingLinePlanner } from '../../../js/ai/control/RacingLinePlanner.js';
import { TacticalController } from '../../../js/ai/tactics/TacticalController.js';
import { buildTrackNavigation } from '../../../js/ai/track/TrackNavigationBuilder.js';

const track = buildTrackNavigation( {
	id: 'difficulty-v2-default',
	cells: TRACK_CELLS,
	checkpoints: [],
}, { useCache: false } );

const SHIFT_EXCEPTIONS = new Set( [
	'id',
	'label',
	'longitudinalCoastEnabled',
	'coastMinTicks',
	'racingLineStrategy',
	'controlledPressureEnabled',
] );

function vehicle( id, s, offset = 0, speed = 8, extras = {} ) {
	const point = track.sampleAtS( s, offset );
	return {
		id,
		position: point.position,
		velocity: { x: point.tangent.x * speed, y: 0, z: point.tangent.z * speed },
		forward: point.tangent,
		speed,
		trackS: point.s,
		lateralError: offset,
		headingDot: 1,
		width: 1.15,
		length: 2.2,
		collisionRadius: VEHICLE_COLLISION_RADIUS,
		isBot: true,
		isActive: true,
		contacts: 0,
		recoveryState: 'NORMAL',
		...extras,
	};
}

function updateTactics( controller, self, opponents, profile ) {
	return controller.update( {
		track,
		self,
		vehicles: [ self, ...opponents ],
		profile,
		desiredSpeed: 14,
	} );
}

describe( 'Difficulty v2 profile contract', () => {
	it( 'is the official control profile and keeps its test alias', () => {
		expect( normalizeBotExperiment( 'difficulty-v2' ) ).toBe( 'control' );
		expect( normalizeBotExperiment( 'difficulty-v2', { testMode: true } ) )
			.toBe( 'difficulty-v2' );
		expect( resolveBotProfile( 'expert' ) )
			.toEqual( {
				...resolveBotProfile( 'expert', 'difficulty-v2', { testMode: true } ),
				experimentId: 'control',
			} );
		expect( BOT_BUILD_VERSION ).toBe( '1.2.0-bots.8' );
		expect( BOT_BENCHMARK_REPORT_VERSION ).toBe( 7 );
		expect( BOT_HASH_VERSION ).toBe( 2 );
	} );

	for ( const difficulty of [ 'easy', 'medium', 'hard' ] ) {
		it( `copies the complete old ${ DIFFICULTY_V2_SOURCE_BY_LEVEL[ difficulty ] } profile into ${ difficulty }`, () => {
			const source = getBotDifficultyProfile( DIFFICULTY_V2_SOURCE_BY_LEVEL[ difficulty ] );
			const shifted = resolveBotProfile( difficulty );
			for ( const [ key, value ] of Object.entries( source ) ) {
				if ( SHIFT_EXCEPTIONS.has( key ) ) continue;
				expect( shifted[ key ], key ).toEqual( value );
			}
			expect( shifted.id ).toBe( difficulty );
			expect( shifted.longitudinalCoastEnabled ).toBe( true );
			expect( shifted.racingLineStrategy ).toBe( 'legacy' );
			expect( shifted.controlledPressureEnabled ).toBe( false );
		} );
	}

	it( 'enables only the new Expert apex line and bounded pressure policy', () => {
		const expert = resolveBotProfile( 'expert' );
		expect( expert.racingLineStrategy ).toBe( 'apex' );
		expect( expert.controlledPressureEnabled ).toBe( true );
		expect( expert.racingLineCompoundGap ).toBe( 5 );
		expect( expert.racingLineSwitchbackGap ).toBe( 2.5 );
		expect( expert.pressureFallbackDelayTicks ).toBe( 12 );
		expect( expert.holdCommittedPassOnStall ).toBe( true );
		expect( expert.contactBudgetTicks ).toBe( 24 );
		expect( expert.contactSpeedAdvantageCap ).toBe( 2.25 );
		expect( expert.maxClosingSpeed ).toBe( 2.75 );
		expect( expert.desiredTouchDepth ).toBe( 0.06 );
		expect( expert.contactPhysicalSeparationMax ).toBe( 0.08 );
		expect( expert.contactRiskLimit ).toBe( 0.9 );
		expect( expert.minEdgeClearanceForContact ).toBe( 0.4 );
		expect( expert.contactPairCooldownTicks ).toBe( 75 );
	} );
} );

describe( 'RacingLinePlanner', () => {
	const planner = new RacingLinePlanner();
	const profile = resolveBotProfile( 'expert' );

	it( 'holds one stable corner through same-direction compound bends', () => {
		const entry = planner.plan( { track, s: 4, vehicleWidth: 1.15, profile } );
		const firstApex = planner.plan( { track, s: 14, vehicleWidth: 1.15, profile } );
		const betweenApexes = planner.plan( { track, s: 20, vehicleWidth: 1.15, profile } );
		const secondApex = planner.plan( { track, s: 28, vehicleWidth: 1.15, profile } );
		const exit = planner.plan( { track, s: 34, vehicleWidth: 1.15, profile } );
		expect( entry.phase ).toBe( 'ENTRY' );
		expect( firstApex.phase ).toBe( 'APEX' );
		expect( betweenApexes.phase ).toBe( 'APEX' );
		expect( secondApex.phase ).toBe( 'APEX' );
		expect( exit.phase ).toBe( 'EXIT' );
		expect( new Set( [
			entry.cornerId,
			firstApex.cornerId,
			betweenApexes.cornerId,
			secondApex.cornerId,
			exit.cornerId,
		] ).size ).toBe( 1 );
		// The first two default bends are left and separated by less than 5 m.
		expect( entry.offset ).toBeGreaterThanOrEqual( 0 );
		expect( firstApex.offset ).toBeLessThan( 0 );
		expect( betweenApexes.offset ).toBeLessThan( 0 );
		expect( secondApex.offset ).toBeLessThan( 0 );
		expect( exit.offset ).toBeGreaterThan( secondApex.offset );
	} );

	it( 'reserves edge margin plus half the vehicle width', () => {
		const plan = planner.plan( { track, s: 14, vehicleWidth: 2.4, profile } );
		expect( Math.abs( plan.offset ) ).toBeLessThanOrEqual( 3.2 - profile.edgeSafetyMargin - 1.2 );
	} );
} );

describe( 'controlled pressure FSM', () => {
	it( 'prefers a clean corridor immediately and commits its absolute offset', () => {
		const profile = resolveBotProfile( 'expert' );
		const controller = new TacticalController( { tieBreaker: 2, styleIndex: 2 } );
		const target = vehicle( 1002, 36, - 0.4, 7.4 );
		const started = updateTactics( controller, vehicle( 1001, 30, 0, 9 ), [ target ], profile );

		expect( started.state ).toBe( 'PREPARE_OVERTAKE' );
		expect( started.candidateClass ).toBe( 'SAFE' );
		expect( started.passCorridorCommitted ).toBe( true );
		expect( started.committedPassOffset ).toBe( started.targetOffset );
		expect( started.pressureFallbackReason ).toBeNull();

		const held = updateTactics(
			controller,
			vehicle( 1001, 31, 0.25, 9 ),
			[ vehicle( 1002, 36.5, - 0.4, 7.4 ) ],
			profile,
		);
		expect( held.passCorridorCommitted ).toBe( true );
		expect( held.targetOffset ).toBe( started.targetOffset );
	} );

	it( 'advances APPROACH to CONTACT to CLEAR and releases the speed cap', () => {
		const profile = resolveBotProfile( 'expert' );
		const controller = new TacticalController( { tieBreaker: 2, styleIndex: 2 } );
		const target = vehicle( 1002, 34.8, 0.05, 7.4 );
		const blockers = [
			vehicle( 1003, 34.8, - 1.9, 7 ),
			vehicle( 1004, 34.8, 1.9, 7 ),
		];
		let approach = null;
		for ( let tick = 0; tick < profile.pressureFallbackDelayTicks; tick ++ ) {
			approach = updateTactics(
				controller,
				vehicle( 1001, 30, 0, 9 ),
				[ target, ...blockers ],
				profile,
			);
			if ( tick < profile.pressureFallbackDelayTicks - 1 ) {
				expect( approach.pressurePhase ).toBe( 'NONE' );
			}
		}
		expect( approach.pressurePhase ).toBe( 'APPROACH' );
		expect( approach.pressureTargetId ).toBe( target.id );
		expect( approach.pressureFallbackReason ).toBe( 'NO_SAFE_CORRIDOR_12_TICKS' );

		const touchingSelf = vehicle( 1001, 34.35, approach.targetOffset, 9 );
		const contact = updateTactics( controller, touchingSelf, [ target, ...blockers ], profile );
		expect( [ 'CONTACT', 'CLEAR' ] ).toContain( contact.pressurePhase );

		const alongsideSelf = vehicle( 1001, 35.5, contact.targetOffset, 9 );
		const clear = updateTactics( controller, alongsideSelf, [ target, ...blockers ], profile );
		expect( clear.pressurePhase ).toBe( 'CLEAR' );
		expect( clear.speedLimit ).toBe( Infinity );
		expect( clear.contactIntent ).toBe( false );
	} );

	it( 'never starts pressure against a recovering target', () => {
		const profile = resolveBotProfile( 'expert' );
		const controller = new TacticalController( { tieBreaker: 2, styleIndex: 2 } );
		const result = updateTactics(
			controller,
			vehicle( 1001, 30, 0, 9 ),
			[ vehicle( 1002, 34.8, 0.05, 7.4, { recoveryState: 'REVERSE' } ) ],
			profile,
		);
		expect( result.pressurePhase ).toBe( 'NONE' );
		expect( result.contactIntent ).toBe( false );
	} );
} );
