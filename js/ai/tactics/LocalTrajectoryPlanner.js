import { evaluateCollisionRisk } from './CollisionRiskEvaluator.js';
import { contactGeometryOffsets } from './ContactPolicy.js';
import { scoreTrajectory } from './TrajectoryScorer.js';

const NORMALIZED_OFFSETS = Object.freeze( [
	- 0.9,
	- 0.75,
	- 0.4,
	- 0.2,
	0,
	0.2,
	0.4,
	0.75,
	0.9,
] );

export class LocalTrajectoryPlanner {

	/**
	 * @param {{
	 *   track: import('../track/TrackNavigationModel.js').TrackNavigationModel,
	 *   self: any,
	 *   opponents: any[],
	 *   profile: any,
	 *   previousOffset: number,
	 *   preferredOffset?: number,
	 *   tieBreaker?: number,
	 *   attackTargetId?: number | null,
	 * }} context
	 */
	plan( context ) {
		const point = context.track.sampleAtS( context.self.trackS + 4 );
		const halfVehicleWidth = Math.max( 0, context.self.width * 0.5 );
		const usableLeft = Math.max(
			0,
			point.leftWidth - context.profile.edgeSafetyMargin - halfVehicleWidth,
		);
		const usableRight = Math.max(
			0,
			point.rightWidth - context.profile.edgeSafetyMargin - halfVehicleWidth,
		);
		/** @type {number[]} */
		const offsets = NORMALIZED_OFFSETS.map( ( normalized ) => (
			normalized < 0 ? normalized * usableLeft : normalized * usableRight
		) );
		if ( context.profile.contactGeometryCandidates && context.attackTargetId != null ) {
			const target = context.opponents.find( ( opponent ) => (
				opponent.id === context.attackTargetId
			) );
			if ( target ) {
				for ( const offset of contactGeometryOffsets( {
					target,
					self: context.self,
					desiredTouchDepth: context.profile.desiredTouchDepth ?? 0.02,
					usableLeft,
					usableRight,
				} ) ) {
					if ( ! offsets.some( ( existing ) => Math.abs( existing - offset ) < 0.04 ) ) {
						offsets.push( offset );
					}
				}
			}
		}
		const candidates = [];
		for ( let index = 0; index < offsets.length; index ++ ) {
			const offset = offsets[ index ];
			const normalized = offset < 0
				? ( usableLeft > 0 ? offset / usableLeft : 0 )
				: ( usableRight > 0 ? offset / usableRight : 0 );
			const clearance = offset < 0 ? usableLeft + offset : usableRight - offset;
			const collision = evaluateCollisionRisk( {
				track: context.track,
				self: context.self,
				opponents: context.opponents,
				targetOffset: offset,
				safetyMargin: context.profile.collisionSafetyMargin,
				laneChangeSeconds: context.profile.laneChangeSeconds,
			} );
			const score = scoreTrajectory( {
				offset,
				previousOffset: context.previousOffset,
				preferredOffset: context.preferredOffset,
				collisionRisk: collision.risk,
				edgeClearance: clearance,
				curvature: point.curvature,
				tieBreaker: ( ( context.tieBreaker ?? 0 ) + index * 17 ) % 997,
			} );
			candidates.push( {
				offset,
				normalizedOffset: normalized,
				score,
				collisionRisk: collision.risk,
				minimumDistance: collision.minimumDistance,
				collisionTime: collision.collisionTime,
				minimumLongitudinalClearance: collision.minimumLongitudinalClearance,
				minimumLateralClearance: collision.minimumLateralClearance,
				blockingVehicleId: collision.blockingVehicleId,
				corridorBlocked: collision.corridorBlocked,
				edgeClearance: clearance,
				curvature: point.curvature,
				geometryTouch: index >= NORMALIZED_OFFSETS.length,
			} );
		}
		candidates.sort( ( a, b ) => (
			b.score - a.score
			|| a.collisionRisk - b.collisionRisk
			|| Math.abs( a.offset ) - Math.abs( b.offset )
			|| a.offset - b.offset
		) );
		return {
			selected: candidates[ 0 ],
			candidates,
		};
	}

}
