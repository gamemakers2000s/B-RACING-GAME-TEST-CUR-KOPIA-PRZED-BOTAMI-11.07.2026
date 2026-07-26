import { describe, expect, it } from 'vitest';
import { TRACK_CELLS } from '../../../js/Track.js';
import { buildTrackNavigation } from '../../../js/ai/track/TrackNavigationBuilder.js';
import { calculatePathLookAhead, PathFollower } from '../../../js/ai/control/PathFollower.js';
import { getBotDifficultyProfile } from '../../../js/ai/config/BotDifficultyProfiles.js';
import { LongitudinalController } from '../../../js/ai/control/LongitudinalController.js';
import { TrackProgressTracker } from '../../../js/ai/progress/TrackProgressTracker.js';
import { stabilizeBotInput } from '../../../js/ai/control/StabilityController.js';

const track = buildTrackNavigation( {
	id: 'default',
	cells: TRACK_CELLS,
	checkpoints: [],
}, { useCache: false } );
const profile = getBotDifficultyProfile( 'medium' );

function followerResult( lateralOffset, forward = null ) {
	const start = track.sampleAtS( 0 );
	const position = {
		x: start.position.x + start.lateral.x * lateralOffset,
		y: 0.5,
		z: start.position.z + start.lateral.z * lateralOffset,
	};
	const vehicleForward = forward ?? start.tangent;
	const projection = track.project( position, null, { fullSearch: true } );
	return new PathFollower().update( {
		track,
		vehicle: { position, forward: vehicleForward, speed: 5 },
		progress: {
			s: projection.s,
			lateralError: projection.lateralError,
			projection,
		},
		targetOffset: 0,
		profile,
		fixedDeltaSeconds: 1 / 60,
	} );
}

describe( 'PathFollower', () => {
	it( 'steers toward the path from both sides', () => {
		expect( followerResult( 1 ).steer ).toBeGreaterThan( 0 );
		expect( followerResult( - 1 ).steer ).toBeLessThan( 0 );
	} );

	it( 'uses finite bounded steering when facing the wrong way', () => {
		const start = track.sampleAtS( 0 );
		const result = followerResult( 0, {
			x: - start.tangent.x,
			y: 0,
			z: - start.tangent.z,
		} );
		expect( Number.isFinite( result.steer ) ).toBe( true );
		expect( Math.abs( result.steer ) ).toBeLessThanOrEqual( 1 );
	} );

	it( 'rate-limits full steering changes', () => {
		const result = followerResult( 3 );
		expect( Math.abs( result.steer ) ).toBeLessThanOrEqual( profile.steeringRateLimit / 60 + 1e-9 );
	} );

	it( 'uses the shared look-ahead horizon supplied by the planner', () => {
		const expected = calculatePathLookAhead( 5, profile );
		expect( followerResult( 0 ).lookAhead ).toBe( expected );
	} );
} );

describe( 'LongitudinalController', () => {
	it( 'separates throttle and brake channels', () => {
		const controller = new LongitudinalController();
		const accelerate = controller.update( {
			currentSpeed: 2,
			targetSpeed: 10,
			profile,
			fixedDeltaSeconds: 1,
		} );
		expect( accelerate.throttle ).toBeGreaterThan( 0 );
		expect( accelerate.brake ).toBe( 0 );
		const brake = controller.update( {
			currentSpeed: 12,
			targetSpeed: 4,
			profile,
			fixedDeltaSeconds: 1,
		} );
		expect( brake.throttle ).toBe( 0 );
		expect( brake.brake ).toBeGreaterThan( 0 );
	} );

	it( 'does not create simultaneous throttle and brake while stabilizing', () => {
		const result = stabilizeBotInput( {
			input: { throttle: 0.8, brake: 0, steer: 1 },
			velocity: { x: 4, y: 0, z: 8 },
			forward: { x: 0, y: 0, z: 1 },
			lateral: { x: 1, y: 0, z: 0 },
			headingError: 2,
			angularSpeed: 3,
		} );
		expect( result.brake ).toBeGreaterThan( 0 );
		expect( result.throttle ).toBe( 0 );
	} );
} );

describe( 'TrackProgressTracker', () => {
	it( 'counts only a forward lap after a full traversal', () => {
		const tracker = new TrackProgressTracker( track );
		for ( let distance = 0; distance <= track.length * 2.1; distance += track.spacing ) {
			const sample = track.sampleAtS( distance );
			tracker.update( sample.position, sample.tangent );
		}
		expect( tracker.lap ).toBeGreaterThanOrEqual( 1 );
		expect( tracker.wrongWayTicks ).toBe( 0 );
	} );
} );
