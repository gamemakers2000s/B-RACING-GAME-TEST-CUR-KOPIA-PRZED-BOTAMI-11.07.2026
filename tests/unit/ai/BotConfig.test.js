import { describe, expect, it } from 'vitest';
import {
	createBotConfig,
	deriveBotSeed,
	normalizeBotSeed,
	normalizeOpponentCount,
	resolveDifficultyForBot,
	resolveSeedForBot,
} from '../../../js/ai/config/BotConfig.js';
import { getBotDifficultyProfile, normalizeBotDifficulty } from '../../../js/ai/config/BotDifficultyProfiles.js';
import { sanitizeBotInput } from '../../../js/ai/BotInput.js';

describe( 'bot configuration', () => {
	it( 'normalizes opponent counts and keeps the production cap', () => {
		expect( normalizeOpponentCount( 0 ) ).toBe( 0 );
		expect( normalizeOpponentCount( '4' ) ).toBe( 4 );
		expect( normalizeOpponentCount( 6 ) ).toBe( 0 );
		expect( normalizeOpponentCount( 'bad', 1 ) ).toBe( 1 );
	} );

	it( 'normalizes difficulty and returns frozen data profiles', () => {
		expect( normalizeBotDifficulty( 'HARD' ) ).toBe( 'hard' );
		expect( normalizeBotDifficulty( 'impossible' ) ).toBe( 'medium' );
		expect( Object.isFrozen( getBotDifficultyProfile( 'easy' ) ) ).toBe( true );
		expect( getBotDifficultyProfile( 'hard' ).targetSpeedMultiplier )
			.toBeGreaterThan( getBotDifficultyProfile( 'medium' ).targetSpeedMultiplier );
	} );

	it( 'creates immutable collision-safe configuration', () => {
		const config = createBotConfig( {
			opponents: 3,
			difficulty: 'expert',
			seed: '99',
			debug: '1',
		} );
		expect( config ).toEqual( {
			opponents: 3,
			difficulty: 'expert',
			seed: 99,
			debug: true,
			collisions: true,
			experiment: 'control',
			testMode: false,
			buildVersion: expect.any( String ),
			difficultyByBotId: {},
			modelByBotId: {},
			seedByBotId: {},
			gridOrder: null,
		} );
		expect( Object.isFrozen( config ) ).toBe( true );
		expect( Object.isFrozen( config.difficultyByBotId ) ).toBe( true );
		expect( Object.isFrozen( config.modelByBotId ) ).toBe( true );
		expect( Object.isFrozen( config.seedByBotId ) ).toBe( true );
	} );

	it( 'resolves optional per-bot difficulty and preserves campaign grid/model data', () => {
		const config = createBotConfig( {
			opponents: 5,
			difficulty: 'medium',
			difficultyByBotId: { 1001: 'expert', 1005: 'easy' },
			modelByBotId: { 1001: 'vehicle-f1-blue' },
			seedByBotId: { 1001: 9001 },
			gridOrder: [ 1005, 1004, 1003, 1002, 1001, 0 ],
		} );
		expect( resolveDifficultyForBot( config, 1001 ) ).toBe( 'expert' );
		expect( resolveDifficultyForBot( config, 1002 ) ).toBe( 'medium' );
		expect( config.modelByBotId[ '1001' ] ).toBe( 'vehicle-f1-blue' );
		expect( resolveSeedForBot( config, 1001, 'round' ) ).toBe( 9001 );
		expect( resolveSeedForBot( config, 1002, 'round' ) ).toBe( deriveBotSeed( config.seed, 1002, 'round' ) );
		expect( config.gridOrder ).toEqual( [ 1005, 1004, 1003, 1002, 1001, 0 ] );
	} );

	it( 'derives stable, bot-specific seeds', () => {
		expect( normalizeBotSeed( '12' ) ).toBe( 12 );
		expect( deriveBotSeed( 123, 1001, 'default' ) ).toBe( deriveBotSeed( 123, 1001, 'default' ) );
		expect( deriveBotSeed( 123, 1001, 'default' ) ).not.toBe( deriveBotSeed( 123, 1002, 'default' ) );
	} );

	it( 'clamps bot inputs and uses the safe fallback for invalid channels', () => {
		expect( sanitizeBotInput( /** @type {any} */ ( {
			throttle: 2,
			brake: - 1,
			steer: 4,
			handbrake: 1,
			resetRequest: 0,
		} ) ) ).toEqual( {
			throttle: 1,
			brake: 0,
			steer: 1,
			handbrake: true,
			resetRequest: false,
		} );
		expect( sanitizeBotInput( null, { safeFallback: true } ).brake ).toBe( 1 );
	} );
} );
