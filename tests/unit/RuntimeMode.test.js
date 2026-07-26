import { describe, expect, it } from 'vitest';
import {
	buildTrackHref,
	formatLobbyModeLabel,
	parseRuntimeMode,
	shouldShowLobbyAtBoot,
	storageKey,
} from '../../js/app/RuntimeMode.js';

describe( 'RuntimeMode', () => {
	it( 'formats merged lobby mode labels without changing runtime state', () => {
		expect( formatLobbyModeLabel( 'race', 'hard' ) ).toBe( 'Race · Hard' );
		expect( formatLobbyModeLabel( 'solo', 'expert' ) ).toBe( 'Solo · Time Attack' );
		expect( formatLobbyModeLabel( 'quick' ) ).toBe( 'Quick Race' );
	} );

	it( 'parses test and debug flags', () => {
		const runtime = parseRuntimeMode( new URLSearchParams( 'test=1&debug=1&mute=1&seed=123' ), /** @type {ImportMetaEnv} */ ( { DEV: false, PROD: true } ) );
		expect( runtime.test ).toBe( true );
		expect( runtime.debug ).toBe( true );
		expect( runtime.mute ).toBe( true );
		expect( runtime.seed ).toBe( 123 );
		expect( runtime.mode ).toBe( 'test' );
		expect( runtime.enableAudio ).toBe( false );
	} );

	it( 'uses separate storage namespace in test mode', () => {
		const runtime = parseRuntimeMode( new URLSearchParams( 'test=1' ), /** @type {ImportMetaEnv} */ ( { DEV: false, PROD: true } ) );
		expect( storageKey( runtime, 'bestLap.' ) ).toBe( 'racing.test.bestLap.' );
	} );

	it( 'parses and freezes deterministic bot URL configuration', () => {
		const runtime = parseRuntimeMode(
			new URLSearchParams( 'test=1&opponents=4&botDifficulty=hard&botSeed=77&botDebug=1&botCollisions=0&botExperiment=recovery-a' ),
			/** @type {ImportMetaEnv} */ ( { DEV: false, PROD: true } ),
		);
		expect( runtime.botConfig ).toEqual( {
			opponents: 4,
			difficulty: 'hard',
			seed: 77,
			debug: true,
			collisions: true,
			experiment: 'recovery-a',
			testMode: true,
		} );
		expect( runtime.botExperiment ).toBe( 'recovery-a' );
		expect( runtime.opponentsExplicit ).toBe( true );
		expect( runtime.botsEnabled ).toBe( true );
		expect( runtime.botCollisions ).toBe( true );
		expect( Object.isFrozen( runtime ) ).toBe( true );
		expect( Object.isFrozen( runtime.botConfig ) ).toBe( true );
	} );

	it( 'ignores botExperiment outside test mode in production', () => {
		const runtime = parseRuntimeMode(
			new URLSearchParams( 'botExperiment=contact-soft&opponents=3' ),
			/** @type {ImportMetaEnv} */ ( { DEV: false, PROD: true } ),
		);
		expect( runtime.botExperiment ).toBe( 'control' );
		expect( runtime.botConfig.experiment ).toBe( 'control' );
		expect( runtime.experimentPreview ).toBe( false );
	} );

	it( 'allows botExperiment preview in DEV without test mode', () => {
		const runtime = parseRuntimeMode(
			new URLSearchParams( 'mode=race&laps=5&opponents=5&botDifficulty=expert&botExperiment=coast-natural&playerGrid=last&playerTelemetry=1' ),
			/** @type {ImportMetaEnv} */ ( { DEV: true, PROD: false } ),
		);
		expect( runtime.test ).toBe( false );
		expect( runtime.experimentPreview ).toBe( true );
		expect( runtime.botExperiment ).toBe( 'coast-natural' );
		expect( runtime.botConfig.experiment ).toBe( 'coast-natural' );
		expect( runtime.botConfig.testMode ).toBe( true );
		expect( runtime.enableAudio ).toBe( true );
		expect( runtime.raceLaps ).toBe( 5 );
		expect( runtime.playerGrid ).toBe( 'last' );
		expect( runtime.playerTelemetry ).toBe( true );
	} );

	it( 'falls back to bots disabled and medium difficulty for invalid values', () => {
		const runtime = parseRuntimeMode(
			new URLSearchParams( 'opponents=99&botDifficulty=impossible&botSeed=nope' ),
			/** @type {ImportMetaEnv} */ ( { DEV: false, PROD: true } ),
		);
		expect( runtime.opponents ).toBe( 0 );
		expect( runtime.botDifficulty ).toBe( 'medium' );
		expect( runtime.botSeed ).toBe( 12345 );
	} );

	it( 'enables debug API in dev without flags', () => {
		const runtime = parseRuntimeMode( new URLSearchParams( '' ), /** @type {ImportMetaEnv} */ ( { DEV: true, PROD: false } ) );
		expect( runtime.enableDebugApi ).toBe( true );
	} );

	it( 'disables debug API in production without flags', () => {
		const runtime = parseRuntimeMode( new URLSearchParams( '' ), /** @type {ImportMetaEnv} */ ( { DEV: false, PROD: true } ) );
		expect( runtime.enableDebugApi ).toBe( false );
	} );

	it.each( [
		[ '', true ],
		[ 'track=default', true ],
		[ 'test=1', false ],
		[ 'track=__draft__', false ],
		[ 'map=legacy-track', false ],
		[ 'mode=race', false ],
		[ 'laps=5', false ],
		[ 'opponents=3', false ],
		[ 'botDifficulty=hard', false ],
	] )( 'decides lobby boot for query "%s"', ( query, expected ) => {
		const runtime = parseRuntimeMode(
			new URLSearchParams( query ),
			/** @type {ImportMetaEnv} */ ( { DEV: false, PROD: true } ),
		);
		expect( shouldShowLobbyAtBoot( runtime ) ).toBe( expected );
	} );

	it( 'buildTrackHref sets track and preserves other params', () => {
		expect( buildTrackHref( 'alpine', '?test=1&debug=1&track=default' ) ).toBe(
			'/?test=1&debug=1&track=alpine',
		);
	} );

	it( 'buildTrackHref drops legacy map param', () => {
		expect( buildTrackHref( 'default', { pathname: '/index.html', search: '?map=abc&touch=1' } ) ).toBe(
			'/index.html?touch=1&track=default',
		);
	} );

	it( 'defaults legacy maps to circuit and requires an explicit point-to-point layout', () => {
		const legacy = parseRuntimeMode(
			new URLSearchParams( 'map=abc' ),
			/** @type {ImportMetaEnv} */ ( { DEV: false, PROD: true } ),
		);
		const sprint = parseRuntimeMode(
			new URLSearchParams( 'map=abc&trackLayout=point-to-point' ),
			/** @type {ImportMetaEnv} */ ( { DEV: false, PROD: true } ),
		);
		expect( legacy.trackLayout ).toBe( 'circuit' );
		expect( sprint.trackLayout ).toBe( 'point-to-point' );
		expect( buildTrackHref( 'default', '?trackLayout=point-to-point&track=old' ) )
			.toBe( '/?track=default' );
	} );
} );
