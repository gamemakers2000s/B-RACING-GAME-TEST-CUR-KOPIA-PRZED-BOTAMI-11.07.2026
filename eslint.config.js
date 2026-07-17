import js from '@eslint/js';
import globals from 'globals';

const workletGlobals = {
	...globals.browser,
	AudioWorkletProcessor: 'readonly',
	registerProcessor: 'readonly',
	sampleRate: 'readonly',
};

export default [
	{
		ignores: [
			'dist/**',
			'node_modules/**',
			'playwright-report/**',
			'test-results/**',
			'public/models/**',
			'public/audio/**',
			'public/sprites/**',
		],
	},
	{
		files: [ 'js/EngineWorklet.js', 'public/js/EngineWorklet.js' ],
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'module',
			globals: workletGlobals,
		},
		rules: {
			...js.configs.recommended.rules,
			'no-unused-vars': [ 'error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' } ],
		},
	},
	{
		files: [ 'js/**/*.js' ],
		ignores: [ 'js/EngineWorklet.js' ],
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'module',
			globals: {
				...globals.browser,
			},
		},
		rules: {
			...js.configs.recommended.rules,
			'no-unused-vars': [ 'error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' } ],
		},
	},
	{
		files: [
			'tests/e2e/**/*.js',
			'tests/helpers/**/*.js',
		],
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'module',
			globals: {
				...globals.browser,
				...globals.node,
			},
		},
		rules: {
			...js.configs.recommended.rules,
			'no-unused-vars': [ 'error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' } ],
		},
	},
	{
		files: [
			'playwright.config.js',
			'playwright.production.config.js',
			'vite.config.js',
			'eslint.config.js',
			'scripts/**/*.mjs',
			'tests/unit/**/*.js',
		],
		ignores: [ 'tests/unit/MedalToast.test.js' ],
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'module',
			globals: {
				...globals.node,
			},
		},
		rules: {
			...js.configs.recommended.rules,
			'no-unused-vars': [ 'error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' } ],
		},
	},
	{
		files: [ 'tests/unit/MedalToast.test.js' ],
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'module',
			globals: {
				...globals.node,
				...globals.browser,
			},
		},
		rules: {
			...js.configs.recommended.rules,
			'no-unused-vars': [ 'error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' } ],
		},
	},
];
