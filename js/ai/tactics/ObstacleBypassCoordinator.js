import { CONTACT_CANDIDATE_CLASSES } from '../config/BotConstants.js';
import { estimatePassTimeSeconds, signedTrackDelta } from './ContactPolicy.js';
import {
	BYPASS_COMMIT_LATERAL,
	BYPASS_SAFE_TIME_SLACK,
	bypassParams,
	detectTrafficBlock,
	evaluateBypassSides,
	updateStationaryTicks,
} from './TrafficBlockContext.js';

/**
 * Shared per-tick assignments so five bots split around a stationary target
 * without flip-flopping left/right each frame.
 */
export class ObstacleBypassCoordinator {

	constructor() {
		/** @type {Map<number, number>} */
		this.stationaryTicksById = new Map();
		/** @type {Map<number, { obstacleId: number, side: -1|1, queueRank: number }>} */
		this._locked = new Map();
		/** @type {Map<number, number>} */
		this._peerWaitTicks = new Map();
	}

	/**
	 * @param {{
	 *   vehicles: readonly any[],
	 *   track: import('../track/TrackNavigationModel.js').TrackNavigationModel,
	 *   botIds: readonly number[],
	 *   profileByBotId: Map<number, any>,
	 * }} value
	 */
	assign( value ) {
		updateStationaryTicks( this.stationaryTicksById, value.vehicles );
		const pathPoint = value.track.sampleAtS( 0 );
		const defaultHalf = Math.min( pathPoint.leftWidth, pathPoint.rightWidth );

		/** @type {Map<number, any>} */
		const next = new Map();
		/** @type {Map<number, any[]>} */
		const byObstacle = new Map();

		for ( const botId of value.botIds ) {
			const self = value.vehicles.find( ( vehicle ) => vehicle.id === botId );
			if ( ! self?.isActive ) {
				this._locked.delete( botId );
				this._peerWaitTicks.delete( botId );
				continue;
			}
			const profile = value.profileByBotId.get( botId );
			const trackWidth = Math.min(
				value.track.sampleAtS( self.trackS ).leftWidth,
				value.track.sampleAtS( self.trackS ).rightWidth,
			) || defaultHalf;
			const block = detectTrafficBlock( {
				self,
				vehicles: value.vehicles,
				trackLength: value.track.length,
				closed: value.track.closed,
				trackWidth,
				stationaryTicksById: this.stationaryTicksById,
				profile,
			} );
			if ( ! block ) {
				this._locked.delete( botId );
				this._peerWaitTicks.delete( botId );
				continue;
			}
			const list = byObstacle.get( block.obstacle.id ) ?? [];
			list.push( { botId, self, block, profile, trackWidth } );
			byObstacle.set( block.obstacle.id, list );
		}

		for ( const [ obstacleId, group ] of byObstacle ) {
			const obstacle = group[ 0 ].block.obstacle;
			group.sort( ( a, b ) => (
				a.block.gap - b.block.gap || a.botId - b.botId
			) );

			/** @type {Map<-1|1, number>} */
			const load = new Map( [ [ - 1, 0 ], [ 1, 0 ] ] );
			/** @type {Map<-1|1, number>} */
			const queueIndex = new Map( [ [ - 1, 0 ], [ 1, 0 ] ] );
			/** @type {Array<{ botId: number, side: -1|1, gap: number }>} */
			const placed = [];

			for ( const entry of group ) {
				const params = bypassParams( entry.profile );
				const point = value.track.sampleAtS( entry.self.trackS );
				const usableLeft = Math.max(
					0.2,
					point.leftWidth - ( entry.profile?.edgeSafetyMargin ?? 0.35 ),
				);
				const usableRight = Math.max(
					0.2,
					point.rightWidth - ( entry.profile?.edgeSafetyMargin ?? 0.35 ),
				);
				const waitTicks = this._peerWaitTicks.get( entry.botId ) ?? 0;
				const sides = evaluateBypassSides( {
					track: value.track,
					self: entry.self,
					obstacle,
					opponents: value.vehicles,
					profile: entry.profile ?? { collisionSafetyMargin: 0.55, edgeSafetyMargin: 0.35 },
					usableLeft,
					usableRight,
					peerWaitReady: waitTicks >= params.peerWaitTicks,
				} );
				const leftOk = ! sides[ - 1 ].forbidden;
				const rightOk = ! sides[ 1 ].forbidden;
				const leftSafe = sides[ - 1 ].candidateClass === CONTACT_CANDIDATE_CLASSES.SAFE;
				const rightSafe = sides[ 1 ].candidateClass === CONTACT_CANDIDATE_CLASSES.SAFE;
				const relativeLateral = entry.self.lateralError - obstacle.lateralError;

				let side = /** @type {-1|1|null} */ ( null );
				const locked = this._locked.get( entry.botId );
				// Keep locked side unless corridor becomes FORBIDDEN.
				if (
					locked
					&& locked.obstacleId === obstacleId
					&& ! sides[ locked.side ].forbidden
				) {
					side = locked.side;
				} else if (
					Math.abs( relativeLateral ) >= BYPASS_COMMIT_LATERAL
					&& ( relativeLateral < 0 ? leftOk : rightOk )
				) {
					side = relativeLateral < 0 ? - 1 : 1;
				} else if ( leftOk || rightOk ) {
					if ( leftOk && rightOk ) {
						side = chooseBypassSide( {
							self: entry.self,
							obstacle,
							left: sides[ - 1 ],
							right: sides[ 1 ],
							leftSafe,
							rightSafe,
							leftLoad: load.get( - 1 ) ?? 0,
							rightLoad: load.get( 1 ) ?? 0,
							botId: entry.botId,
							laneChangeSeconds: params.laneChangeSeconds,
							gap: entry.block.gap,
						} );
					} else {
						side = leftOk ? - 1 : 1;
					}
				}

				if ( side == null ) {
					this._locked.delete( entry.botId );
					this._peerWaitTicks.delete( entry.botId );
					next.set( entry.botId, {
						obstacleId,
						side: 0,
						queueRank: 0,
						laneLeaderId: null,
						gap: entry.block.gap,
						stationaryTicks: entry.block.stationaryTicks,
						leftRisk: sides[ - 1 ].risk,
						rightRisk: sides[ 1 ].risk,
						leftClass: sides[ - 1 ].candidateClass,
						rightClass: sides[ 1 ].candidateClass,
						corridorClass: CONTACT_CANDIDATE_CLASSES.FORBIDDEN,
						mode: 'queue',
						reason: entry.block.reason,
						targetOffset: entry.self.lateralError,
						peerContactTargetId: null,
					} );
					continue;
				}

				const chosen = sides[ side ];
				if (
					chosen.candidateClass === CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT
					&& params.peerWaitTicks > 0
					&& ! leftSafe && ! rightSafe
				) {
					this._peerWaitTicks.set( entry.botId, waitTicks + 1 );
				} else if ( chosen.candidateClass === CONTACT_CANDIDATE_CLASSES.SAFE ) {
					this._peerWaitTicks.delete( entry.botId );
				}

				const rank = queueIndex.get( side ) ?? 0;
				queueIndex.set( side, rank + 1 );
				load.set( side, ( load.get( side ) ?? 0 ) + 1 + chosen.risk );
				this._locked.set( entry.botId, { obstacleId, side, queueRank: rank } );
				placed.push( { botId: entry.botId, side, gap: entry.block.gap } );

				// Parallel streams: any legal side is bypass unless corridor FORBIDDEN.
				const mode = chosen.forbidden ? 'queue' : 'bypass';
				next.set( entry.botId, {
					obstacleId,
					side,
					queueRank: rank,
					laneLeaderId: null,
					gap: entry.block.gap,
					stationaryTicks: entry.block.stationaryTicks,
					leftRisk: sides[ - 1 ].risk,
					rightRisk: sides[ 1 ].risk,
					leftClass: sides[ - 1 ].candidateClass,
					rightClass: sides[ 1 ].candidateClass,
					corridorClass: chosen.candidateClass,
					mode,
					reason: entry.block.reason,
					targetOffset: chosen.offset,
					peerContactTargetId: chosen.peerContactTargetId,
				} );
			}

			// Lane leaders: nearest bot ahead on the same side.
			for ( const row of placed ) {
				const assignment = next.get( row.botId );
				if ( ! assignment ) continue;
				let leaderId = null;
				let bestGap = Infinity;
				for ( const other of placed ) {
					if ( other.botId === row.botId || other.side !== row.side ) continue;
					const self = value.vehicles.find( ( vehicle ) => vehicle.id === row.botId );
					const lead = value.vehicles.find( ( vehicle ) => vehicle.id === other.botId );
					if ( ! self || ! lead ) continue;
					const gap = signedTrackDelta(
						self.trackS,
						lead.trackS,
						value.track.length,
						value.track.closed,
					);
					if ( gap > 0.05 && gap < bestGap ) {
						bestGap = gap;
						leaderId = other.botId;
					}
				}
				assignment.laneLeaderId = leaderId;
				if ( leaderId != null ) {
					const self = value.vehicles.find( ( vehicle ) => vehicle.id === row.botId );
					const lead = value.vehicles.find( ( vehicle ) => vehicle.id === leaderId );
					const minGap = self && lead
						? ( self.length + lead.length ) * 0.5 + 0.6 + 0.12 * self.speed
						: 2.5;
					if ( bestGap < minGap * 0.85 ) {
						assignment.mode = 'queue';
					}
				}
			}
		}

		for ( const botId of this._locked.keys() ) {
			if ( ! next.has( botId ) ) this._locked.delete( botId );
		}
		return next;
	}

	/**
	 * @param {number} botId
	 */
	clearBot( botId ) {
		this._locked.delete( botId );
		this._peerWaitTicks.delete( botId );
	}

	reset() {
		this.stationaryTicksById.clear();
		this._locked.clear();
		this._peerWaitTicks.clear();
	}

}

/**
 * Prefer SAFE when within 0.20 s of CONTROLLED_CONTACT; else pick the faster corridor.
 * @param {{
 *   self: any,
 *   obstacle: any,
 *   left: any,
 *   right: any,
 *   leftSafe: boolean,
 *   rightSafe: boolean,
 *   leftLoad: number,
 *   rightLoad: number,
 *   botId: number,
 *   laneChangeSeconds: number,
 *   gap: number,
 * }} value
 * @returns {-1|1}
 */
function chooseBypassSide( value ) {
	if ( value.leftSafe !== value.rightSafe ) {
		const safeSide = /** @type {-1|1} */ ( value.leftSafe ? - 1 : 1 );
		const contactSide = /** @type {-1|1} */ ( value.leftSafe ? 1 : - 1 );
		const safe = value.leftSafe ? value.left : value.right;
		const contact = value.leftSafe ? value.right : value.left;
		if ( contact.candidateClass === CONTACT_CANDIDATE_CLASSES.CONTROLLED_CONTACT ) {
			const safeTime = estimatePassTimeSeconds( {
				self: value.self,
				target: value.obstacle,
				candidate: {
					offset: safe.offset,
					minimumLongitudinalClearance: value.gap,
				},
				laneChangeSeconds: value.laneChangeSeconds,
			} );
			const contactTime = estimatePassTimeSeconds( {
				self: value.self,
				target: value.obstacle,
				candidate: {
					offset: contact.offset,
					minimumLongitudinalClearance: value.gap,
				},
				laneChangeSeconds: value.laneChangeSeconds,
			} );
			if ( safeTime <= contactTime + BYPASS_SAFE_TIME_SLACK ) return safeSide;
			return contactSide;
		}
		return safeSide;
	}
	if ( value.leftLoad < value.rightLoad ) return - 1;
	if ( value.rightLoad < value.leftLoad ) return 1;
	return ( value.botId & 1 ) === 0 ? - 1 : 1;
}
