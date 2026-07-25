import { describe, expect, it } from 'vitest';
import {
	DEFAULT_GAME_MODE,
	DEFAULT_RACE_LAPS,
	GAME_MODES,
	normalizeGameMode,
	normalizeRaceLaps,
	resolveOpponentsForMode,
} from '../../js/race/GameMode.js';
import { computeStandings, raceDistance, positionForId } from '../../js/race/RaceStandings.js';
import { RaceSession } from '../../js/race/RaceSession.js';
import { labelForVehicleId, PLAYER_RACE_LABEL } from '../../js/race/RaceLabels.js';
import { checkpointDelta } from '../../js/ui/CheckpointToast.js';

describe( 'GameMode', () => {
	it( 'normalizes mode and laps', () => {
		expect( normalizeGameMode( 'race' ) ).toBe( GAME_MODES.RACE );
		expect( normalizeGameMode( 'nope' ) ).toBe( DEFAULT_GAME_MODE );
		expect( normalizeRaceLaps( 3 ) ).toBe( 3 );
		expect( normalizeRaceLaps( 1 ) ).toBe( 1 );
		expect( normalizeRaceLaps( 99 ) ).toBe( DEFAULT_RACE_LAPS );
	} );

	it( 'forces solo opponents to zero and race to at least one', () => {
		expect( resolveOpponentsForMode( GAME_MODES.SOLO, 5 ) ).toBe( 0 );
		expect( resolveOpponentsForMode( GAME_MODES.RACE, 0 ) ).toBe( 3 );
		expect( resolveOpponentsForMode( GAME_MODES.RACE, 2 ) ).toBe( 2 );
	} );
} );

describe( 'RaceStandings', () => {
	const length = 100;

	it( 'ranks by race distance and breaks ties by id', () => {
		const standings = computeStandings( [
			{ id: 2, progress: { lap: 1, s: 10, hasStarted: true } },
			{ id: 0, progress: { lap: 1, s: 50, hasStarted: true } },
			{ id: 1, progress: { lap: 0, s: 90, hasStarted: true } },
		], length );
		expect( standings.map( ( row ) => row.id ) ).toEqual( [ 0, 2, 1 ] );
		expect( positionForId( standings, 0 ) ).toBe( 1 );
		expect( raceDistance( { lap: 1, s: 10, hasStarted: true }, length ) ).toBe( 110 );
	} );

	it( 'applies pre-start correction behind the start line', () => {
		expect( raceDistance( { lap: 0, s: 90, hasStarted: false }, length ) ).toBe( - 10 );
	} );

	it( 'uses ordinary distance and explicit finish order for an open track', () => {
		const standings = computeStandings( [
			{ id: 3, progress: { s: 99, hasStarted: true } },
			{ id: 2, progress: { s: 100, hasStarted: true, finishedOrder: 1 } },
			{ id: 1, progress: { s: 100, hasStarted: true, finishedOrder: 0 } },
		], length, { closed: false } );
		expect( standings.map( ( row ) => row.id ) ).toEqual( [ 1, 2, 3 ] );
		expect( raceDistance( { lap: 9, s: 40, hasStarted: true }, length, false ) ).toBe( 40 );
	} );
} );

describe( 'RaceSession', () => {
	it( 'finishes when the player completes total laps and freezes standings', () => {
		const session = new RaceSession( { totalLaps: 2, trackLength: 100 } );
		session.updateStandings( [
			{ id: 0, progress: { lap: 1, s: 20, hasStarted: true } },
			{ id: 1001, progress: { lap: 1, s: 40, hasStarted: true } },
		] );
		expect( session.onPlayerLapComplete( 1 ) ).toBe( false );
		expect( session.isFinished() ).toBe( false );

		session.updateStandings( [
			{ id: 0, progress: { lap: 2, s: 5, hasStarted: true } },
			{ id: 1001, progress: { lap: 1, s: 80, hasStarted: true } },
		] );
		expect( session.onPlayerLapComplete( 2 ) ).toBe( true );
		expect( session.isFinished() ).toBe( true );
		expect( session.getPlayerPosition() ).toBe( 1 );
		expect( session.getRaceState().active ).toBe( false );

		session.updateStandings( [
			{ id: 0, progress: { lap: 2, s: 5, hasStarted: true } },
			{ id: 1001, progress: { lap: 3, s: 0, hasStarted: true } },
		] );
		expect( session.getPlayerPosition() ).toBe( 1 );
		expect( session.finalStandings?.[ 0 ].id ).toBe( 0 );
	} );

	it( 'keeps bots racing for the campaign finish window and finalizes early when all finish', () => {
		const ids = [ 0, 1001, 1002 ];
		const session = new RaceSession( {
			totalLaps: 1,
			trackLength: 100,
			postPlayerFinishSeconds: 10,
		} );
		session.updateStandings( ids.map( ( id ) => ( {
			id,
			progress: { lap: id === 0 ? 1 : 0, s: id === 0 ? 0 : 80, hasStarted: true },
		} ) ) );
		session.markFinished( 0, { lap: 1, s: 0, hasStarted: true } );
		expect( session.onPlayerLapComplete( 1 ) ).toBe( true );
		expect( session.status ).toBe( 'player-finished' );
		expect( session.isActive() ).toBe( true );
		expect( session.updateFinishWindow( 9.5, ids ) ).toBe( false );
		expect( session.finishWindowRemaining ).toBeCloseTo( 0.5 );

		session.markFinished( 1001, { lap: 1, s: 0, hasStarted: true } );
		session.markFinished( 1002, { lap: 1, s: 0, hasStarted: true } );
		session.updateStandings( [] );
		expect( session.updateFinishWindow( 0, ids ) ).toBe( true );
		expect( session.isFinished() ).toBe( true );
		expect( session.getRaceState().active ).toBe( false );
	} );

	it( 'finalizes a campaign race when the simulation-time finish window expires', () => {
		const session = new RaceSession( {
			totalLaps: 1,
			trackLength: 100,
			postPlayerFinishSeconds: 10,
		} );
		session.markFinished( 0, { lap: 1, s: 0, hasStarted: true } );
		session.updateStandings( [ { id: 1001, progress: { lap: 0, s: 75, hasStarted: true } } ] );
		session.onPlayerLapComplete( 1 );
		expect( session.updateFinishWindow( 10, [ 0, 1001 ] ) ).toBe( true );
		expect( session.isFinished() ).toBe( true );
	} );
	it( 'keeps finished bots in standings after they leave live entries', () => {
		const session = new RaceSession( { totalLaps: 2, trackLength: 100 } );
		session.updateStandings( [
			{ id: 0, progress: { lap: 0, s: 10, hasStarted: true } },
			{ id: 1001, progress: { lap: 1, s: 50, hasStarted: true } },
		] );
		expect( session.markFinished( 1001, { lap: 2, s: 0, hasStarted: true } ) ).toBe( true );
		expect( session.markFinished( 1001, { lap: 2, s: 0, hasStarted: true } ) ).toBe( false );
		expect( session.isFinishedVehicle( 1001 ) ).toBe( true );

		const standings = session.updateStandings( [
			{ id: 0, progress: { lap: 0, s: 20, hasStarted: true } },
		] );
		expect( standings.map( ( row ) => row.id ) ).toEqual( [ 1001, 0 ] );
		expect( standings[ 0 ].position ).toBe( 1 );
		expect( session.getFinishedIds() ).toEqual( [ 1001 ] );
	} );
} );

describe( 'RaceLabels', () => {
	it( 'labels player and bots', () => {
		expect( labelForVehicleId( 0 ) ).toBe( PLAYER_RACE_LABEL );
		expect( labelForVehicleId( 1001 ) ).toBe( 'Bot 1' );
		expect( labelForVehicleId( 1003 ) ).toBe( 'Bot 3' );
	} );
} );

describe( 'race checkpoint deltas', () => {
	it( 'compares against race reference splits, not missing indexes', () => {
		expect( checkpointDelta( 12.5, [ 12.0, 24.0 ], 0 ) ).toBeCloseTo( 0.5 );
		expect( checkpointDelta( 23.2, [ 12.0, 24.0 ], 1 ) ).toBeCloseTo( - 0.8 );
		expect( checkpointDelta( 12.5, [], 0 ) ).toBeNull();
		expect( checkpointDelta( 12.5, null, 0 ) ).toBeNull();
	} );
} );
