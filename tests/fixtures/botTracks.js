/**
 * Deterministic editor-format circuits used by bot unit, integration, and E2E
 * tests. The current editor contract has fixed track width, so fixture variety
 * focuses on topology, size, corner frequency, and bump pieces.
 */

/**
 * @returns {{
 *   id:string,
 *   name:string,
 *   cells:Array<[number,number,string,number]>,
 *   checkpoints:Array<{gx:number,gz:number,orient:number}>,
 * }}
 */
function rectangleTrack( id, name, width, height, bumpKeys = [] ) {
	const maxX = width - 1;
	const maxZ = height - 1;
	const bumpSet = new Set( bumpKeys );
	/** @type {Array<[number,number,string,number]>} */
	const cells = [
		[ 0, 0, 'track-corner', 16 ],
		[ maxX, 0, 'track-corner', 0 ],
		[ maxX, maxZ, 'track-corner', 22 ],
		[ 0, maxZ, 'track-corner', 10 ],
	];
	for ( let x = 1; x < maxX; x ++ ) {
		cells.push( [ x, 0, bumpSet.has( `${ x },0` ) ? 'track-bump' : 'track-straight', 16 ] );
		cells.push( [
			x,
			maxZ,
			bumpSet.has( `${ x },${ maxZ }` ) ? 'track-bump' : 'track-straight',
			16,
		] );
	}
	for ( let z = 1; z < maxZ; z ++ ) {
		cells.push( [ 0, z, bumpSet.has( `0,${ z }` ) ? 'track-bump' : 'track-straight', 0 ] );
		cells.push( [
			maxX,
			z,
			z === 1 ? 'track-finish' : bumpSet.has( `${ maxX },${ z }` ) ? 'track-bump' : 'track-straight',
			0,
		] );
	}
	return {
		id,
		name,
		cells,
		checkpoints: [
			{ gx: Math.floor( maxX / 2 ), gz: maxZ, orient: 16 },
			{ gx: 0, gz: Math.max( 1, Math.floor( maxZ / 2 ) ), orient: 0 },
		],
	};
}

/** @type {Array<[number,number,string,number]>} */
const TECHNICAL_CELLS = [
	[ -3, -3, 'track-corner', 16 ],
	[ -2, -3, 'track-straight', 22 ],
	[ -1, -3, 'track-straight', 22 ],
	[ 0, -3, 'track-corner', 0 ],
	[ -3, -2, 'track-straight', 0 ],
	[ 0, -2, 'track-straight', 0 ],
	[ -3, -1, 'track-corner', 10 ],
	[ -2, -1, 'track-corner', 0 ],
	[ 0, -1, 'track-straight', 0 ],
	[ -2, 0, 'track-straight', 10 ],
	[ 0, 0, 'track-finish', 0 ],
	[ -2, 1, 'track-straight', 10 ],
	[ 0, 1, 'track-straight', 0 ],
	[ -2, 2, 'track-corner', 10 ],
	[ -1, 2, 'track-straight', 16 ],
	[ 0, 2, 'track-corner', 22 ],
];

export const BOT_TRACK_FIXTURES = Object.freeze( {
	simpleLoop: rectangleTrack( 'bot-simple-loop', 'Bot 01 — Simple loop', 5, 4 ),
	switchbacks: {
		id: 'bot-switchbacks',
		name: 'Bot 02 — Switchbacks',
		cells: TECHNICAL_CELLS.map( ( cell ) => /** @type {[number,number,string,number]} */ ( [ ...cell ] ) ),
		checkpoints: [
			{ gx: -2, gz: 1, orient: 10 },
			{ gx: -2, gz: -3, orient: 22 },
		],
	},
	fastLoop: rectangleTrack( 'bot-fast-loop', 'Bot 03 — Fast loop', 9, 6 ),
	compactLoop: rectangleTrack( 'bot-compact-loop', 'Bot 04 — Compact loop', 4, 3 ),
	longLoop: rectangleTrack( 'bot-long-loop', 'Bot 05 — Long loop', 11, 5 ),
	bumps: rectangleTrack(
		'bot-bumps',
		'Bot 06 — Bumps',
		7,
		5,
		[ '2,0', '4,0', '6,2', '3,4', '0,2' ],
	),
	editorLoop: rectangleTrack( 'bot-editor-loop', 'Bot 07 — Editor loop', 6, 5, [ '3,4' ] ),
	multiBotCompact: rectangleTrack( 'bot-multi-compact', 'Bot 08 — Multi-bot compact', 5, 5 ),
	enduranceLoop: rectangleTrack( 'bot-endurance-loop', 'Bot 09 — Endurance loop', 12, 7 ),
	recoveryLoop: {
		...rectangleTrack( 'bot-recovery-loop', 'Bot 10 — Recovery loop', 7, 5 ),
		testPoses: Object.freeze( {
			wrongWayS: 30,
			offTrackS: 52,
			offTrackOffset: 4.2,
		} ),
	},
} );

export const EDITOR_BOT_TRACK = BOT_TRACK_FIXTURES.editorLoop;
