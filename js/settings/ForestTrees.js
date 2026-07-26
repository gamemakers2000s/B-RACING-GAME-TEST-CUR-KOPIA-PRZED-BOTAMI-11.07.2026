/** @typedef {{ id: string, label: string }} ForestTreesOption */

/** @type {ForestTreesOption[]} */
export const FOREST_TREES = [
	{ id: 'classic', label: 'Forest Classic' },
	{ id: 'alt', label: 'Forest Alt' },
];

export const DEFAULT_FOREST_TREES = 'classic';

const FOREST_TREE_IDS = new Set( FOREST_TREES.map( ( v ) => v.id ) );

/**
 * @param {unknown} raw
 * @returns {string}
 */
export function normalizeForestTrees( raw ) {
	if ( typeof raw === 'string' && FOREST_TREE_IDS.has( raw ) ) return raw;
	return DEFAULT_FOREST_TREES;
}

/**
 * @param {string} forestTrees
 * @returns {string}
 */
export function forestTreesModelId( forestTrees ) {
	return forestTrees === 'alt'
		? 'decoration-forest-trees-alt'
		: 'decoration-forest-trees-classic';
}
