export class StuckDetector {

	constructor() {
		this.noProgressTicks = 0;
		this.offTrackTicks = 0;
		this.collisionStallTicks = 0;
		this.lastContacts = 0;
		this.localWrongWayTicks = 0;
		this.clearHeadingTicks = 0;
		this.detectorCooldownTicks = 0;
		this.armed = true;
	}

	/**
	 * @param {{
	 *   speed: number,
	 *   throttle: number,
	 *   progressDelta: number,
	 *   lateralError: number,
	 *   trackWidth: number,
	 *   wrongWayTicks: number,
	 *   headingDot?: number,
	 *   yawRate?: number,
	 *   contacts: number,
	 *   raceActive?: boolean,
	 *   patienceTicks: number,
	 *   wrongWayTriggerTicks?: number,
	 *   noProgressTriggerTicks?: number,
	 *   collisionStallTriggerTicks?: number,
	 *   offTrackTriggerTicks?: number,
	 *   localWrongWay?: boolean,
	 *   wrongWayArmHeading?: number,
	 *   wrongWayProgressMax?: number,
	 *   wrongWayClearTicks?: number,
	 *   detectorCooldownTicks?: number,
	 *   suppressTrafficStall?: boolean,
	 * }} value
	 */
	update( value ) {
		if ( value.raceActive === false ) {
			this.reset();
			return null;
		}
		if ( this.detectorCooldownTicks > 0 ) this.detectorCooldownTicks --;

		const tryingToDrive = value.throttle > 0.32;
		const notMoving = value.speed < 0.65 && Math.abs( value.progressDelta ) < 0.012;
		if ( tryingToDrive && notMoving ) this.noProgressTicks ++;
		else this.noProgressTicks = Math.max( 0, this.noProgressTicks - 3 );

		if ( Math.abs( value.lateralError ) > value.trackWidth + 0.35 ) this.offTrackTicks ++;
		else this.offTrackTicks = Math.max( 0, this.offTrackTicks - 2 );

		const newContact = value.contacts > this.lastContacts;
		this.lastContacts = value.contacts;
		if ( newContact && notMoving && tryingToDrive ) this.collisionStallTicks += 12;
		else this.collisionStallTicks = Math.max( 0, this.collisionStallTicks - 1 );

		const headingDot = value.headingDot ?? 1;
		const yawRate = Math.abs( value.yawRate ?? 0 );
		const stabilizingSpin = yawRate > 2.5;

		if ( value.localWrongWay ) {
			const armHeading = value.wrongWayArmHeading ?? - 0.65;
			const progressMax = value.wrongWayProgressMax ?? 0.005;
			if ( headingDot < armHeading && value.progressDelta <= progressMax && ! stabilizingSpin ) {
				this.localWrongWayTicks ++;
				this.clearHeadingTicks = 0;
			} else {
				this.localWrongWayTicks = 0;
				if ( headingDot > 0.65 && value.progressDelta > 0 ) this.clearHeadingTicks ++;
				else this.clearHeadingTicks = 0;
			}
			const clearNeed = value.wrongWayClearTicks ?? 30;
			if ( ! this.armed && this.clearHeadingTicks >= clearNeed ) {
				this.armed = true;
			}
		} else {
			this.localWrongWayTicks = 0;
			this.clearHeadingTicks = 0;
			this.armed = true;
		}

		if ( this.detectorCooldownTicks > 0 || ! this.armed ) {
			return null;
		}

		const wrongWayTrigger = value.wrongWayTriggerTicks ?? 75;
		const offTrackTrigger = value.offTrackTriggerTicks ?? 70;
		const stallTrigger = value.collisionStallTriggerTicks
			?? Math.max( 45, value.patienceTicks * 0.5 );
		const noProgressTrigger = value.noProgressTriggerTicks ?? value.patienceTicks;

		let reason = null;
		if ( value.localWrongWay ) {
			if ( this.localWrongWayTicks > wrongWayTrigger ) reason = 'WRONG_WAY';
		} else if (
			value.wrongWayTicks > wrongWayTrigger
			&& headingDot < - 0.25
		) {
			// Require current wrong-way attitude. A stale wrongWayTicks counter
			// after a successful realign must not immediately re-enter recovery.
			reason = 'WRONG_WAY';
		}
		if ( ! reason && this.offTrackTicks > offTrackTrigger ) reason = 'OFF_TRACK';
		const suppressStall = value.suppressTrafficStall === true && headingDot >= 0.45;
		if ( ! reason && ! suppressStall && this.collisionStallTicks > stallTrigger ) {
			reason = 'COLLISION_STALL';
		}
		if ( ! reason && ! suppressStall && this.noProgressTicks > noProgressTrigger ) {
			reason = 'NO_PROGRESS';
		}
		if ( reason ) {
			if ( value.localWrongWay ) {
				this.armed = false;
				this.localWrongWayTicks = 0;
				this.detectorCooldownTicks = value.detectorCooldownTicks ?? 0;
			}
			return reason;
		}
		return null;
	}

	/**
	 * @param {number} [cooldownTicks]
	 */
	beginIncidentCooldown( cooldownTicks = 0 ) {
		this.detectorCooldownTicks = Math.max( this.detectorCooldownTicks, cooldownTicks );
		this.armed = false;
		this.localWrongWayTicks = 0;
		this.clearHeadingTicks = 0;
	}

	reset() {
		this.noProgressTicks = 0;
		this.offTrackTicks = 0;
		this.collisionStallTicks = 0;
		this.localWrongWayTicks = 0;
		this.clearHeadingTicks = 0;
		this.detectorCooldownTicks = 0;
		this.armed = true;
	}

}
