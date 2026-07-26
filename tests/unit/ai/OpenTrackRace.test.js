import { describe, expect, it } from 'vitest';
import { buildTrackNavigation } from '../../../js/ai/track/TrackNavigationBuilder.js';
import { TrackProgressTracker } from '../../../js/ai/progress/TrackProgressTracker.js';
import { createSpawnGrid, validateSpawnGrid } from '../../../js/ai/SpawnGrid.js';
import { RaceSession } from '../../../js/race/RaceSession.js';

const SPRINT = {
	id: 'open-race-fixture',
	name: 'Open race fixture',
	layout: /** @type {const} */ ( 'point-to-point' ),
	cells: /** @type {[number, number, string, number][]} */ ( [
		[ 0, 0, 'track-straight', 0 ],
		[ 0, 1, 'track-straight', 0 ],
		[ 0, 2, 'track-straight', 0 ],
		[ 0, 3, 'track-finish', 0 ],
	] ),
	checkpoints: [],
};

describe( 'open-track progress and race order', () => {
	it( 'spawns the grid behind start and emits one finished state without laps', () => {
		const track = buildTrackNavigation( SPRINT, { useCache: false } );
		const start = track.sampleAtS( 0 );
		/** @type {{ position: [number, number, number], angle: number }} */
		const playerSpawn = {
			position: [ start.position.x, 0.5, start.position.z ],
			angle: Math.atan2( start.tangent.x, start.tangent.z ),
		};
		const grid = createSpawnGrid( track, 3, playerSpawn );
		expect( validateSpawnGrid( grid ).valid ).toBe( true );
		expect( grid.slice( 1 ).every( ( spawn ) => spawn.position[ 2 ] < start.position.z ) ).toBe( true );

		const tracker = new TrackProgressTracker( track );
		for ( const ratio of [ 0, 0.2, 0.6, 0.9, 1 ] ) {
			const sample = track.sampleAtS( track.length * ratio );
			tracker.update( sample.position, sample.tangent, { fullSearch: true } );
		}
		const state = tracker.getState();
		expect( state.finished ).toBe( true );
		expect( state.progress ).toBe( 1 );
		expect( state.lap ).toBe( 0 );
	} );

	it( 'keeps finish order ahead of unfinished progress when the player ends the race', () => {
		const session = new RaceSession( {
			totalLaps: 3,
			trackLength: 100,
			closed: false,
		} );
		expect( session.totalLaps ).toBe( 1 );
		session.markFinished( 1001, { s: 100, hasStarted: true } );
		session.markFinished( 0, { s: 100, hasStarted: true } );
		session.updateStandings( [
			{ id: 0, progress: { s: 100, hasStarted: true } },
			{ id: 1002, progress: { s: 92, hasStarted: true } },
			{ id: 1003, progress: { s: 60, hasStarted: true } },
		] );
		expect( session.standings.map( ( row ) => row.id ) ).toEqual( [ 1001, 0, 1002, 1003 ] );
		expect( session.onPlayerLapComplete( 1 ) ).toBe( true );
		expect( session.finalStandings?.map( ( row ) => row.id ) ).toEqual( [ 1001, 0, 1002, 1003 ] );
	} );
} );
