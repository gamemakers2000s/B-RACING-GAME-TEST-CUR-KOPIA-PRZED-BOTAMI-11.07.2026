import os from 'node:os';

/** Hard cap on parallel Playwright workers (Chromium headless instances). */
export const PLAYWRIGHT_WORKER_CAP = 2;

/**
 * Playwright parallel workers: min(half of logical CPUs, PLAYWRIGHT_WORKER_CAP).
 * Override: PLAYWRIGHT_WORKERS or PLAYWRIGHT_MAX_WORKERS (both capped at 2).
 */
export function resolvePlaywrightWorkers() {
	const native = process.env.PLAYWRIGHT_WORKERS;
	if ( native !== undefined && native !== '' ) {
		return Math.max( 1, Math.min( PLAYWRIGHT_WORKER_CAP, Number( native ) ) );
	}
	const customMax = process.env.PLAYWRIGHT_MAX_WORKERS;
	if ( customMax !== undefined && customMax !== '' ) {
		return Math.max( 1, Math.min( PLAYWRIGHT_WORKER_CAP, Number( customMax ) ) );
	}
	const halfCores = Math.max( 1, Math.floor( os.cpus().length / 2 ) );
	return Math.min( PLAYWRIGHT_WORKER_CAP, halfCores );
}
