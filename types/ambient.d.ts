/// <reference types="vite/client" />

declare function registerProcessor(
	name: string,
	processorCtor: new ( options?: AudioWorkletNodeOptions ) => AudioWorkletProcessor
): void;

declare class AudioWorkletProcessor {
	constructor( options?: AudioWorkletNodeOptions );
	process(
		inputs: Float32Array[][],
		outputs: Float32Array[][],
		parameters: Record<string, Float32Array>
	): boolean;
	readonly port: MessagePort;
}

declare const sampleRate: number;

interface Window {
	__GAME_READY__?: boolean;
	__GAME_DEBUG__?: import('../js/debug/DebugBridge.js').DebugBridge;
	__GAME_BOOT_ERROR__?: { message: string; stack?: string; name?: string };
	__LISTENER_COUNTS__?: () => { keydown: number; keyup: number; blur: number };
	__editorGetCellCount?: () => number;
	__editorEncodeMap?: () => string;
	__editorGetCheckpoints?: () => { gx: number; gz: number; orient: number }[];
	__editorGetTrackId?: () => string;
}
