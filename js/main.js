import { GameApp } from './app/GameApp.js';
import { parseRuntimeMode, buildTrackHref } from './app/RuntimeMode.js';
import { resolveCampaignRuntime } from './campaign/CampaignRuntime.js';
import { serializeError } from './debug/ErrorCollector.js';
import { isValidTrackId } from './maps/TrackValidator.js';
import { createPlatform } from './platform/createPlatform.js';
import { FullscreenToggle } from './ui/FullscreenToggle.js';
import './ui/hud.css';
import './ui/lobby/lobby.css';
import './ui/ui-refresh.css';
import { showTrackErrorScreen, TrackMapLoadError } from './ui/TrackErrorScreen.js';

window.__GAME_READY__ = false;

let campaignStorage = null;
try {
	campaignStorage = window.localStorage;
} catch { /* Campaign links fail closed when storage is unavailable. */ }

let search = new URLSearchParams( window.location.search );
let runtime = parseRuntimeMode( search, import.meta.env );
runtime = resolveCampaignRuntime( runtime, campaignStorage );

// Remembered-track fallback: a plain boot in normal play restores the track
// last picked in the lobby. Explicit `?track=` / `?map=` links always win.
if ( ! runtime.test && ! runtime.campaignRequested && ! runtime.track && ! runtime.map ) {
	try {
		const stored = window.localStorage.getItem( 'racing.settings.lastTrackId' );
		if ( stored && isValidTrackId( stored ) && stored !== '__draft__' ) {
			window.history.replaceState( null, '', buildTrackHref( stored, window.location ) );
			search = new URLSearchParams( window.location.search );
			runtime = parseRuntimeMode( search, import.meta.env );
			runtime = resolveCampaignRuntime( runtime, campaignStorage );
		}
	} catch { /* Storage unavailable — boot the default track. */ }
}

const platform = createPlatform( import.meta.env );
const fullscreenToggle = new FullscreenToggle();
const app = new GameApp( { runtime, platform, fullscreenToggle } );

try {

	await platform.init();
	platform.loadingStart();
	platform.loadingProgress( 0.1 );

	await app.init();

	platform.loadingProgress( 1 );
	platform.loadingFinished();
	app.start();
	platform.gameplayStart();

} catch ( error ) {

	fullscreenToggle.destroy();
	if ( error instanceof TrackMapLoadError ) {
		platform.loadingFinished();
		showTrackErrorScreen( error );
	} else {
		window.__GAME_BOOT_ERROR__ = serializeError( error );
		throw error;
	}

}
