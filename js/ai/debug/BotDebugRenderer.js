import * as THREE from 'three';

export const BOT_DEBUG_COLORS = Object.freeze( {
	referencePath: 0x36d6b0,
	candidatePath: 0x5f78a8,
	selectedPath: 0xffc857,
	nearestPoint: 0xff4fa3,
	lookAheadPoint: 0xfff08a,
} );

const CANDIDATE_COUNT = 9;
const TRAJECTORY_POINT_COUNT = 10;

function formatNumber( value, digits = 2 ) {
	return Number.isFinite( value ) ? value.toFixed( digits ) : '—';
}

function setLinePoints( line, points ) {
	const positions = new Float32Array( points.length * 3 );
	for ( let index = 0; index < points.length; index ++ ) {
		const point = points[ index ];
		positions[ index * 3 ] = point.x;
		positions[ index * 3 + 1 ] = point.y + 0.12;
		positions[ index * 3 + 2 ] = point.z;
	}
	line.geometry.setAttribute( 'position', new THREE.BufferAttribute( positions, 3 ) );
	line.geometry.computeBoundingSphere();
}

/**
 * Read-only visual diagnostics for one selected bot. It never writes to AI,
 * vehicle, clock, or physics state, so enabling it cannot alter bot hashes.
 */
export class BotDebugRenderer {

	/**
	 * @param {{
	 *   scene: THREE.Scene,
	 *   track: import('../track/TrackNavigationModel.js').TrackNavigationModel,
	 *   manager: import('../BotManager.js').BotManager,
	 *   document?: Document,
	 * }} options
	 */
	constructor( options ) {
		this.scene = options.scene;
		this.track = options.track;
		this.manager = options.manager;
		this.document = options.document ?? document;
		this.group = new THREE.Group();
		this.group.name = 'bot-debug-renderer';
		this.group.renderOrder = 1000;
		this.scene.add( this.group );

		const referenceGeometry = new THREE.BufferGeometry().setFromPoints(
			this.track.points.map( ( point ) => new THREE.Vector3(
				point.position.x,
				point.position.y + 0.08,
				point.position.z,
			) ),
		);
		this.referenceLine = new THREE.LineLoop(
			referenceGeometry,
			new THREE.LineBasicMaterial( {
				color: BOT_DEBUG_COLORS.referencePath,
				transparent: true,
				opacity: 0.52,
				depthTest: false,
			} ),
		);
		this.referenceLine.renderOrder = 1000;
		this.group.add( this.referenceLine );

		this.candidateLines = [];
		for ( let index = 0; index < CANDIDATE_COUNT; index ++ ) {
			const line = new THREE.Line(
				new THREE.BufferGeometry(),
				new THREE.LineBasicMaterial( {
					color: BOT_DEBUG_COLORS.candidatePath,
					transparent: true,
					opacity: 0.34,
					depthTest: false,
				} ),
			);
			line.visible = false;
			line.renderOrder = 1001;
			this.candidateLines.push( line );
			this.group.add( line );
		}

		const markerGeometry = new THREE.SphereGeometry( 0.18, 10, 8 );
		this.nearestMarker = new THREE.Mesh(
			markerGeometry,
			new THREE.MeshBasicMaterial( {
				color: BOT_DEBUG_COLORS.nearestPoint,
				depthTest: false,
			} ),
		);
		this.lookAheadMarker = new THREE.Mesh(
			markerGeometry,
			new THREE.MeshBasicMaterial( {
				color: BOT_DEBUG_COLORS.lookAheadPoint,
				depthTest: false,
			} ),
		);
		this.nearestMarker.renderOrder = 1002;
		this.lookAheadMarker.renderOrder = 1002;
		this.group.add( this.nearestMarker, this.lookAheadMarker );

		this.panel = this._createPanel();
		this._onViewportResize = () => this._positionPanelBelowLapTimer();
		const ResizeObserverClass = this.document.defaultView?.ResizeObserver;
		this.panelAnchor = null;
		this.panelAnchorObserver = ResizeObserverClass
			? new ResizeObserverClass( this._onViewportResize )
			: null;
		this.document.defaultView?.addEventListener( 'resize', this._onViewportResize );
		this._syncPanelAnchor();
	}

	update() {
		this._syncPanelAnchor();
		const id = this.manager.selectedBotId;
		const state = this.manager.getBotState( id );
		const input = this.manager.getBotInput( id );
		const entity = this.manager.registry.get( id );
		if ( ! state || ! input || ! entity ) {
			this.group.visible = false;
			if ( this.panel ) this.panel.hidden = true;
			return;
		}

		this.group.visible = true;
		if ( this.panel ) this.panel.hidden = false;
		const nearest = this.track.points[ state.pathCursor ] ?? this.track.points[ 0 ];
		this.nearestMarker.position.set(
			nearest.position.x,
			nearest.position.y + 0.26,
			nearest.position.z,
		);
		const lookAhead = state.lookAheadPoint ?? nearest.position;
		this.lookAheadMarker.position.set( lookAhead.x, ( lookAhead.y ?? 0 ) + 0.26, lookAhead.z );

		const candidates = state.trajectoryCandidates ?? [];
		const horizon = Math.max( 8, state.lookAhead * 2.5 );
		for ( let index = 0; index < this.candidateLines.length; index ++ ) {
			const line = this.candidateLines[ index ];
			const candidate = candidates[ index ];
			if ( ! candidate ) {
				line.visible = false;
				continue;
			}
			const points = [];
			for ( let step = 0; step < TRAJECTORY_POINT_COUNT; step ++ ) {
				const distance = horizon * step / ( TRAJECTORY_POINT_COUNT - 1 );
				points.push( this.track.sampleAtS( state.trackS + distance, candidate.offset ).position );
			}
			setLinePoints( line, points );
			const selected = Math.abs(
				candidate.offset - ( state.selectedTrajectory?.offset ?? state.targetOffset ),
			) < 1e-5;
			line.material.color.setHex(
				selected ? BOT_DEBUG_COLORS.selectedPath : BOT_DEBUG_COLORS.candidatePath,
			);
			line.material.opacity = selected ? 0.96 : 0.3;
			line.visible = true;
		}

		const seed = this.manager.getBots().find( ( bot ) => bot.id === id )?.seed;
		const vehiclePosition = entity.vehicle.spherePos;
		if ( this.panel ) {
			this.panel.textContent = [
				`BOT ${ id }  seed ${ seed ?? '—' }`,
				`${ state.tacticalState }  /  ${ state.recoveryState }`,
				`cursor ${ state.pathCursor }  progress ${ formatNumber( state.progress * 100, 1 ) }%`,
				`nearest ${ formatNumber( nearest.position.x, 1 ) }, ${ formatNumber( nearest.position.z, 1 ) }`,
				`position ${ formatNumber( vehiclePosition.x, 1 ) }, ${ formatNumber( vehiclePosition.z, 1 ) }`,
				`speed ${ formatNumber( state.currentSpeed ) }  target ${ formatNumber( state.targetSpeed ) }`,
				`long ${ state.longitudinalMode ?? 'DRIVE' }  coast ${ state.coastReason ?? '—' }  t ${ state.coastTicks ?? 0 }`,
				`limit ${ state.speedLimitSource ?? '—' }  d ${ formatNumber( state.limitingDistance ) }  v ${ formatNumber( state.limitingSpeed ) }`,
				`reqDecel ${ formatNumber( state.requiredDeceleration ) }  coastDist ${ formatNumber( state.coastDistance ) }`,
				`rawGas ${ formatNumber( state.rawThrottleDemand ) }  gas ${ formatNumber( input.throttle ) }  brake ${ formatNumber( input.brake ) }  steer ${ formatNumber( input.steer ) }`,
				`lateral ${ formatNumber( state.lateralError ) }  heading ${ formatNumber( state.headingError ) }`,
				`line ${ state.racingLinePhase ?? 'NONE' }  corner ${ state.cornerId ?? '—' }:${ state.cornerApexIndex ?? '—' }  planned ${ formatNumber( state.plannedRacingOffset ) }`,
				`tracking ${ formatNumber( state.offsetTrackingError ) }  committed ${ state.passCorridorCommitted ? formatNumber( state.committedPassOffset ) : '—' }`,
				`pressure ${ state.pressurePhase ?? 'NONE' }  target ${ state.pressureTargetId ?? '—' }  fallback ${ state.pressureFallbackReason ?? '—' }  abort ${ state.pressureAbortReason ?? '—' }`,
				`target ${ state.passTargetId ?? state.opponentId ?? '—' }  gap ${ formatNumber( state.opponentGap ) } m`,
				`pass ${ state.passSide ?? '—' }  confirm ${ state.passConfirmTicks }/15`,
				`obstacle ${ state.obstacleTargetId ?? '—' }  gap ${ formatNumber( state.obstacleGap ) }  hold ${ state.obstacleStationaryTicks ?? 0 }`,
				`bypass ${ state.bypassSide ?? '—' }  queue ${ state.bypassQueueRank ?? 0 }  class ${ state.bypassCorridorClass ?? '—' }`,
				`leader ${ state.bypassLaneLeaderId ?? '—' }  peer ${ state.peerContactTargetId ?? '—' }`,
				`ttc ${ formatNumber( state.timeToLateralClear ) }  tti ${ formatNumber( state.timeToImpact ) }  lim ${ formatNumber( state.bypassSpeedLimit ) }`,
				`brake ${ state.brakeReason ?? '—' }  remain ${ formatNumber( state.lateralClearanceRemaining ) }`,
				`block ${ state.trafficBlockReason ?? '—' }  recoveryHold ${ state.recoverySuppressedByTraffic ? 'yes' : 'no' }`,
				`corridor L ${ formatNumber( state.corridorRiskLeft ) }  R ${ formatNumber( state.corridorRiskRight ) }`,
				`risk ${ formatNumber( state.collisionRisk ) }  offset ${ formatNumber( state.targetOffset ) }`,
				`look-ahead ${ formatNumber( state.lookAhead ) }`,
			].join( '\n' );
		}
	}

	destroy() {
		this.panelAnchorObserver?.disconnect();
		this.document?.defaultView?.removeEventListener( 'resize', this._onViewportResize );
		this.panelAnchor = null;
		this.panelAnchorObserver = null;
		this._onViewportResize = null;
		this.panel?.remove();
		this.panel = null;
		this.group.removeFromParent();
		this.referenceLine.geometry.dispose();
		this.referenceLine.material.dispose();
		for ( const line of this.candidateLines ) {
			line.geometry.dispose();
			line.material.dispose();
		}
		this.nearestMarker.geometry.dispose();
		this.nearestMarker.material.dispose();
		this.lookAheadMarker.material.dispose();
		this.candidateLines.length = 0;
		this.scene = null;
		this.manager = null;
		this.track = null;
		this.document = null;
	}

	_createPanel() {
		this.document.getElementById( 'bot-debug-overlay' )?.remove();
		const panel = this.document.createElement( 'pre' );
		panel.id = 'bot-debug-overlay';
		panel.className = 'bot-debug-overlay ui-panel';
		panel.dataset.testid = 'bot-debug-overlay';
		panel.setAttribute( 'aria-label', 'Selected bot diagnostics' );
		panel.textContent = 'Bot diagnostics waiting for simulation…';
		this.document.body.appendChild( panel );
		return panel;
	}

	_syncPanelAnchor() {
		const lapTimer = this.document.getElementById( 'lap-timer' );
		if ( lapTimer === this.panelAnchor ) return;
		this.panelAnchorObserver?.disconnect();
		this.panelAnchor = lapTimer;
		if ( lapTimer ) this.panelAnchorObserver?.observe( lapTimer );
		this._positionPanelBelowLapTimer();
	}

	_positionPanelBelowLapTimer() {
		if ( ! this.panel ) return;
		const lapTimer = this.panelAnchor;
		if ( ! lapTimer ) {
			this.panel.style.removeProperty( '--bot-debug-top' );
			return;
		}
		const bottom = lapTimer.getBoundingClientRect().bottom;
		if ( bottom > 0 ) {
			this.panel.style.setProperty( '--bot-debug-top', `${ Math.ceil( bottom + 8 ) }px` );
		}
	}

}
