import type { ErrorWatch } from '../tests/helpers/ErrorWatch.js';

declare module '@playwright/test' {
	interface PlaywrightTestArgs {
		errorWatch: ErrorWatch;
	}
}
