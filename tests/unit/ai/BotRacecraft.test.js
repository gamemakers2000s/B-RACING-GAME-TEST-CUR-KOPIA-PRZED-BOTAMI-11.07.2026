import { describe, expect, it } from 'vitest';
import { TRACK_CELLS } from '../../../js/Track.js';
import { getBotDifficultyProfile } from '../../../js/ai/config/BotDifficultyProfiles.js';
import { TacticalController } from '../../../js/ai/tactics/TacticalController.js';
import { buildTrackNavigation } from '../../../js/ai/track/TrackNavigationBuilder.js';

const track = buildTrackNavigation( {
	id: 'racecraft-default',
	cells: TRACK_CELLS,
	checkpoints: [],
}, { useCache: false } );

function vehicle( id, s, offset = 0, speed = 8 ) {
	const point = track.sampleAtS( s, offset );
	return {
		id,
		position: point.position,
		velocity: {
			x: point.tangent.x * speed,
			y: 0,
			z: point.tangent.z * speed,
		},
		forward: point.tangent,
		speed,
		trackS: point.s,
		lateralError: offset,
		headingDot: 1,
		width: 1.15,
		length: 2.2,
		isBot: true,
		isActive: true,
		contacts: 0,
	};
}

function update( controller, self, opponents, difficulty = 'hard', desiredSpeed = 14 ) {
	return controller.update( {
		track,
		self,
		vehicles: [ self, ...opponents ],
		profile: getBotDifficultyProfile( difficulty ),
		desiredSpeed,
	} );
}

describe( 'competitive racecraft', () => {
	it( 'starts moving into the open opposite corridor instead of waiting', () => {
		const controller = new TacticalController( { tieBreaker: 4 } );
		const self = vehicle( 1001, 30, 0, 9 );
		const leader = vehicle( 1002, 38, - 1.15, 5 );
		const result = update( controller, self, [ leader ] );

		expect( result.state ).toBe( 'PREPARE_OVERTAKE' );
		expect( result.passTargetId ).toBe( leader.id );
		expect( result.passSide ).toBe( 'right' );
		expect( result.targetOffset ).toBeGreaterThan( self.lateralError );
	} );

	it( 'uses the other side when one passing corridor is occupied', () => {
		const controller = new TacticalController( { tieBreaker: 2 } );
		const self = vehicle( 1001, 30, 0, 9 );
		const leader = vehicle( 1002, 38, 0, 5 );
		const leftBlocker = vehicle( 1003, 34, - 1.8, 8 );
		const result = update( controller, self, [ leader, leftBlocker ] );

		expect( result.state ).toBe( 'PREPARE_OVERTAKE' );
		expect( result.passSide ).toBe( 'right' );
		expect( result.targetOffset ).toBeGreaterThan( 0 );
	} );

	it( 'does not force a pass when both corridors are occupied', () => {
		const controller = new TacticalController( { tieBreaker: 2 } );
		const self = vehicle( 1001, 30, 0, 9 );
		const leader = vehicle( 1002, 38, 0, 5 );
		const blockers = [
			vehicle( 1003, 38, - 1.8, 5 ),
			vehicle( 1004, 38, 1.8, 5 ),
		];
		const result = update( controller, self, [ leader, ...blockers ] );

		expect( result.state ).not.toBe( 'PREPARE_OVERTAKE' );
		expect( result.state ).not.toBe( 'OVERTAKE_LEFT' );
		expect( result.state ).not.toBe( 'OVERTAKE_RIGHT' );
	} );

	it( 'confirms a pass only after three metres for fifteen consecutive ticks', () => {
		const controller = new TacticalController( { tieBreaker: 4 } );
		let self = vehicle( 1001, 30, 0, 10 );
		let target = vehicle( 1002, 36, - 1, 5 );
		update( controller, self, [ target ], 'hard', 14 );

		for ( let tick = 0; tick < 14; tick ++ ) {
			self = vehicle( 1001, 44 + tick * 0.1, 1.7, 10 );
			target = vehicle( 1002, 40 + tick * 0.1, - 0.2, 5 );
			const result = update( controller, self, [ target ], 'hard', 14 );
			expect( result.completedPassTargetId ).toBeNull();
		}
		const completed = update(
			controller,
			vehicle( 1001, 46, 1.7, 10 ),
			[ vehicle( 1002, 42, - 0.2, 5 ) ],
			'hard',
			14,
		);
		expect( completed.completedPassTargetId ).toBe( 1002 );
		expect( completed.state ).toBe( 'RETURN_TO_LINE' );
	} );

	it( 'holds one defensive line through overlap without weaving', () => {
		const controller = new TacticalController( { tieBreaker: 6 } );
		const self = vehicle( 1001, 40, 0, 7 );
		let attacker = vehicle( 1002, 34, 1.2, 10 );
		const started = update( controller, self, [ attacker ], 'expert', 14 );

		expect( started.state ).toBe( 'DEFEND' );
		const committedOffset = started.targetOffset;
		attacker = vehicle( 1002, 39.4, - 1.2, 10 );
		for ( let tick = 0; tick < 12; tick ++ ) {
			const held = update( controller, self, [ attacker ], 'expert', 14 );
			expect( held.state ).toBe( 'DEFEND' );
			expect( held.targetOffset ).toBe( committedOffset );
		}
	} );

	it( 'uses a deterministic tie break for identical snapshots', () => {
		const self = vehicle( 1001, 30, 0, 9 );
		const leader = vehicle( 1002, 38, 0, 5 );
		const first = update( new TacticalController( { tieBreaker: 77 } ), self, [ leader ] );
		const second = update( new TacticalController( { tieBreaker: 77 } ), self, [ leader ] );

		expect( second.passSide ).toBe( first.passSide );
		expect( second.targetOffset ).toBe( first.targetOffset );
	} );
} );
