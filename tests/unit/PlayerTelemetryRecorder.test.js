import { describe, expect, it } from 'vitest';
import { PlayerTelemetryRecorder } from '../../js/debug/PlayerTelemetryRecorder.js';

describe( 'PlayerTelemetryRecorder', () => {
	it( 'records bounded player and opponent samples and lap summaries', () => {
		const recorder = new PlayerTelemetryRecorder( {
			trackId: 'default',
			laps: 5,
			playerGrid: 'last',
		} );
		const state = {
			frame: 3,
			lap: 1,
			lapTime: 0.05,
			input: { steer: 0.5, throttle: 1, brake: 0, reverse: 0, source: 'keyboard' },
			appliedInput: { x: 0.5, z: 1 },
			player: {
				position: { x: 1, y: 0.5, z: 2 },
				velocity: { x: 3, y: 0, z: 4 },
				quaternion: { x: 0, y: 0, z: 0, w: 1 },
				driveSpeed: 0.4,
				contacts: 1,
			},
			progress: { s: 12, progress: 0.25, lateralError: - 0.4, headingDot: 0.99, wrongWayTicks: 0 },
			racePosition: 6,
			opponents: [ {
				id: 1001,
				position: { x: 2, y: 0.5, z: 3 },
				velocity: { x: 4, y: 0, z: 0 },
				progress: { s: 15, progress: 0.3, lateralError: 0.2, headingDot: 1, wrongWayTicks: 0 },
			} ],
		};
		recorder.sample( 0.05, state );
		recorder.noteLap( { lapTime: 8.5, splits: [ 2.1, 4.2 ] } );
		const output = recorder.complete( [ { position: 1, id: 0, label: 'YOU' } ] );

		expect( output.metadata ).toMatchObject( { trackId: 'default', laps: 5, playerGrid: 'last' } );
		expect( output.summary ).toMatchObject( { sampleRateHz: 20, sampleCount: 1, lapCount: 1, bestLap: 8.5, completed: true } );
		expect( output.samples[ 0 ] ).toMatchObject( {
			racePosition: 6,
			speedMps: 5,
			input: { steer: 0.5, throttle: 1, legacyZ: 1 },
			opponents: [ { id: 1001 } ],
		} );
	} );
} );
