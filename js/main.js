import { GameApp } from './app/GameApp.js';
import { parseRuntimeMode } from './app/RuntimeMode.js';
import { serializeError } from './debug/ErrorCollector.js';

window.__GAME_READY__ = false;

const runtime = parseRuntimeMode( new URLSearchParams( window.location.search ), import.meta.env );
const app = new GameApp( { runtime } );

try {

	await app.init();
	app.start();

} catch ( error ) {

	window.__GAME_BOOT_ERROR__ = serializeError( error );
	throw error;

}
