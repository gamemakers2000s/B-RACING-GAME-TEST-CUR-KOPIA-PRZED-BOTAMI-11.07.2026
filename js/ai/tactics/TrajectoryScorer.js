/**
 * @param {{
 *   offset: number,
 *   previousOffset: number,
 *   preferredOffset?: number,
 *   collisionRisk: number,
 *   edgeClearance: number,
 *   curvature: number,
 *   tieBreaker?: number,
 * }} candidate
 */
export function scoreTrajectory( candidate ) {
	const preferred = candidate.preferredOffset ?? 0;
	const lineCost = Math.abs( candidate.offset - preferred ) * 1.8;
	const changeCost = Math.abs( candidate.offset - candidate.previousOffset ) * 0.9;
	const collisionCost = candidate.collisionRisk * 120;
	const edgeCost = candidate.edgeClearance <= 0
		? 1000
		: 3 / Math.max( 0.1, candidate.edgeClearance );
	const curvatureCost = Math.abs( candidate.curvature ) * Math.abs( candidate.offset ) * 2.5;
	const tie = ( candidate.tieBreaker ?? 0 ) * 1e-6;
	return 20 - lineCost - changeCost - collisionCost - edgeCost - curvatureCost + tie;
}
