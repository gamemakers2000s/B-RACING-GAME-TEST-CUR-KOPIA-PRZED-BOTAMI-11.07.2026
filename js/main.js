import { GameApp } from './app/GameApp.js';
import { parseRuntimeMode } from './app/RuntimeMode.js';
import { serializeError } from './debug/ErrorCollector.js';
import { createPlatform } from './platform/createPlatform.js';
import './ui/hud.css';

window.__GAME_READY__ = false;

const runtime = parseRuntimeMode( new URLSearchParams( window.location.search ), import.meta.env );
const platform = createPlatform( import.meta.env );
const app = new GameApp( { runtime, platform } );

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

	window.__GAME_BOOT_ERROR__ = serializeError( error );
	throw error;

}
