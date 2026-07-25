import { CAMPAIGN_DIFFICULTY_PRESETS } from '../../campaign/CampaignConstants.js';

function escapeHtml( value ) {
	return String( value ?? '' )
		.replaceAll( '&', '&amp;' )
		.replaceAll( '<', '&lt;' )
		.replaceAll( '>', '&gt;' )
		.replaceAll( '"', '&quot;' )
		.replaceAll( "'", '&#039;' );
}

function presetLabel( preset ) {
	return preset === 'campaign-default'
		? 'Campaign default (mixed roster)'
		: `${ preset.charAt( 0 ).toUpperCase() }${ preset.slice( 1 ) } (uniform)`;
}

function roundLabel( round ) {
	return `Round ${ Number( round.index ) + 1 } · ${ round.trackId } · ${ round.laps } ${ round.laps === 1 ? 'lap' : 'laps' }`;
}

export class CampaignHubScreen {
	constructor( callbacks = {} ) {
		this._callbacks = callbacks;
		this._view = 'hub';
		this._slotId = null;
		this._preview = null;
		this._error = '';
		this._busy = false;
		const root = document.createElement( 'section' );
		root.className = 'campaign-screen lobby-screen';
		root.hidden = true;
		root.setAttribute( 'data-testid', 'campaign-screen' );
		root.addEventListener( 'click', ( event ) => this._onClick( event ) );
		root.addEventListener( 'change', ( event ) => {
			const select = /** @type {HTMLSelectElement | null} */ ( event.target instanceof Element
				? event.target.closest( '[data-campaign-difficulty]' )
				: null );
			if ( select ) this._difficultyPreset = select.value;
		} );
		this.root = root;
	}

	open( options = {} ) {
		this._error = options.error || '';
		this._slotId = Number.isInteger( options.slotId ) ? Number( options.slotId ) : null;
		this._view = options.archive === true ? 'archive' : ( this._slotId ? 'season' : 'hub' );
		this.root.hidden = false;
		this.render();
	}

	close() {
		this.root.hidden = true;
	}

	handleEscape() {
		if ( this._view === 'hub' ) return false;
		this._view = this._view === 'preview' ? 'season' : 'hub';
		if ( this._view === 'hub' ) this._slotId = null;
		this._error = '';
		this.render();
		return true;
	}

	refresh() {
		this.render();
	}

	_slots() {
		return this._callbacks.getSlots?.() ?? [];
	}

	_archive() {
		return this._callbacks.getArchive?.() ?? [];
	}

	render() {
		if ( this.root.hidden ) return;
		if ( this._view === 'setup' ) this._renderSetup();
		else if ( this._view === 'season' ) this._renderSeason();
		else if ( this._view === 'preview' ) this._renderPreview();
		else if ( this._view === 'archive' ) this._renderArchive();
		else this._renderHub();
	}

	_header( title, subtitle, back = false ) {
		return (
			'<header class="campaign-screen__header">' +
				( back ? '<button type="button" class="campaign-back" data-campaign-action="back">← Back</button>' : '<span></span>' ) +
				`<div><span class="campaign-kicker">Season MVP</span><h2>${ escapeHtml( title ) }</h2><p>${ escapeHtml( subtitle ) }</p></div>` +
				'<span></span>' +
			'</header>'
		);
	}

	_errorMarkup() {
		return this._error ? `<div class="campaign-alert" role="alert">${ escapeHtml( this._error ) }</div>` : '';
	}

	_renderHub() {
		const slots = this._slots();
		const cards = slots.map( ( slot ) => {
			const campaign = slot.campaign;
			const damaged = slot.status === 'corrupted';
			const round = campaign?.rounds?.[ campaign.currentRoundIndex ];
			const pendingArchive = campaign?.status === 'completed-pending-archive';
			return (
				`<article class="campaign-slot${ damaged ? ' is-damaged' : '' }" data-testid="campaign-slot-${ slot.slotId }">` +
					`<span class="campaign-slot__number">Slot ${ slot.slotId }</span>` +
					`<h3>${ campaign ? ( pendingArchive ? 'Archive pending' : `Round ${ campaign.currentRoundIndex + 1 } of 4` ) : ( damaged ? 'Damaged save' : 'Empty slot' ) }</h3>` +
					`<p>${ campaign ? `${ escapeHtml( round?.trackId ) } · ${ escapeHtml( presetLabel( campaign.difficultyPreset ) ) }` : escapeHtml( slot.error ?? 'Start a new four-round season.' ) }</p>` +
					( pendingArchive
						? `<button type="button" class="campaign-primary" data-campaign-action="retry-archive" data-slot="${ slot.slotId }">Retry archive</button>`
						: campaign
							? `<button type="button" class="campaign-primary" data-campaign-action="continue" data-slot="${ slot.slotId }">Continue season</button>`
						: damaged
							? `<button type="button" class="campaign-danger" data-campaign-action="delete-slot" data-slot="${ slot.slotId }">Delete damaged save</button>`
							: `<button type="button" class="campaign-primary" data-campaign-action="new" data-slot="${ slot.slotId }">New campaign</button>` ) +
				'</article>'
			);
		} ).join( '' );
		this.root.innerHTML = this._header( 'Campaign', 'Four tracks. Six drivers. One deterministic season.' ) +
			this._errorMarkup() +
			`<div class="campaign-slots">${ cards }</div>` +
			'<div class="campaign-screen__footer"><button type="button" class="campaign-secondary" data-campaign-action="archive">Season archive</button><button type="button" class="campaign-secondary" data-campaign-action="exit">Back to race setup</button></div>';
	}

	_renderSetup() {
		const options = CAMPAIGN_DIFFICULTY_PRESETS.map( ( preset ) =>
			`<option value="${ preset }"${ preset === ( this._difficultyPreset ?? 'campaign-default' ) ? ' selected' : '' }>${ escapeHtml( presetLabel( preset ) ) }</option>`,
		).join( '' );
		this.root.innerHTML = this._header( `New campaign · Slot ${ this._slotId }`, 'Choose the season difficulty. Track order, grids and rivals are then locked.', true ) +
			this._errorMarkup() +
			'<div class="campaign-setup-card ui-panel">' +
				'<label>Difficulty preset<select data-campaign-difficulty>' + options + '</select></label>' +
				'<ul><li>4 rounds: sprint, 3 laps, 3 laps, 5 laps</li><li>Points: 10 · 7 · 5 · 3 · 2 · 1</li><li>Reverse championship grid after round one</li></ul>' +
				`<button type="button" class="campaign-primary" data-campaign-action="create"${ this._busy ? ' disabled' : '' }>${ this._busy ? 'Creating…' : 'Create season' }</button>` +
			'</div>';
	}

	_renderSeason() {
		const slot = this._slots().find( ( item ) => item.slotId === this._slotId );
		const campaign = slot?.campaign;
		if ( ! campaign ) {
			this._view = 'hub';
			this._slotId = null;
			this._error = slot?.error ?? 'Campaign save is unavailable.';
			this._renderHub();
			return;
		}
		const standings = campaign.standings.map( ( row ) =>
			`<tr${ row.driverId === 0 ? ' class="is-player"' : '' }><td>P${ row.position }</td><th>${ escapeHtml( row.label ) }</th><td>${ row.points }</td><td>${ row.wins }</td></tr>`,
		).join( '' );
		const rounds = campaign.rounds.map( ( round ) =>
			`<li class="campaign-round is-${ round.status }"><span>${ escapeHtml( roundLabel( round ) ) }</span><b>${ escapeHtml( round.status ) }</b></li>`,
		).join( '' );
		this.root.innerHTML = this._header( `Season · Slot ${ campaign.slotId }`, `${ presetLabel( campaign.difficultyPreset )} · seed ${ campaign.seed }`, true ) +
			this._errorMarkup() +
			'<div class="campaign-season-grid">' +
				`<section class="ui-panel"><h3>Calendar</h3><ol class="campaign-rounds">${ rounds }</ol><button type="button" class="campaign-primary" data-campaign-action="preview">Round ${ campaign.currentRoundIndex + 1 } preview</button></section>` +
				`<section class="ui-panel"><h3>Standings</h3><table class="campaign-table"><thead><tr><th>Pos</th><th>Driver</th><th>Pts</th><th>Wins</th></tr></thead><tbody>${ standings }</tbody></table></section>` +
			'</div>' +
			'<div class="campaign-screen__footer"><button type="button" class="campaign-danger" data-campaign-action="delete-slot" data-slot="' + campaign.slotId + '">Delete season</button></div>';
	}

	_renderPreview() {
		if ( ! this._preview ) {
			this._view = 'season';
			this._renderSeason();
			return;
		}
		const grid = this._preview.gridOrder.map( ( id, index ) => {
			const driver = this._preview.drivers.find( ( item ) => Number( item.id ) === Number( id ) );
			return `<li><b>P${ index + 1 }</b><span>${ escapeHtml( driver?.label ?? id ) }</span></li>`;
		} ).join( '' );
		this.root.innerHTML = this._header( `Round ${ this._preview.roundIndex + 1 } preview`, `${ this._preview.trackId } · ${ this._preview.laps } ${ this._preview.laps === 1 ? 'lap' : 'laps' }`, true ) +
			this._errorMarkup() +
			'<div class="campaign-preview ui-panel">' +
				`<div><span class="campaign-kicker">Starting grid</span><ol>${ grid }</ol></div>` +
				`<div><p>Round seed <b>${ this._preview.roundSeed }</b></p><p>Finish window <b>10 sim seconds</b></p><button type="button" class="campaign-primary" data-campaign-action="launch">Start round</button></div>` +
			'</div>';
	}

	_renderArchive() {
		const archive = this._archive();
		const entries = archive.length === 0
			? '<p class="campaign-empty">No completed seasons yet.</p>'
			: archive.map( ( entry ) => (
				`<article class="campaign-archive-card"><div><span>${ escapeHtml( entry.medal ) }</span><h3>P${ entry.finalPosition } · ${ entry.points } pts</h3><p>${ escapeHtml( entry.completedAt ) }</p></div><button type="button" class="campaign-danger" data-campaign-action="delete-archive" data-id="${ escapeHtml( entry.campaignId ) }">Delete</button></article>`
			) ).join( '' );
		this.root.innerHTML = this._header( 'Season archive', 'Completed campaigns are immutable snapshots.', true ) +
			this._errorMarkup() + `<div class="campaign-archive">${ entries }</div>`;
	}

	async _onClick( event ) {
		const button = event.target instanceof Element ? event.target.closest( '[data-campaign-action]' ) : null;
		if ( ! button || this._busy ) return;
		const action = button.getAttribute( 'data-campaign-action' );
		const slotId = Number( button.getAttribute( 'data-slot' ) );
		this._error = '';
		if ( action === 'exit' ) return this._callbacks.onExit?.();
		if ( action === 'back' ) return this.handleEscape();
		if ( action === 'archive' ) { this._view = 'archive'; this.render(); return; }
		if ( action === 'new' ) { this._slotId = slotId; this._view = 'setup'; this._difficultyPreset = 'campaign-default'; this.render(); return; }
		if ( action === 'continue' ) { this._slotId = slotId; this._view = 'season'; this.render(); return; }
		if ( action === 'preview' ) {
			try {
				this._preview = this._callbacks.startRound?.( this._slotId );
				this._view = 'preview';
			} catch ( error ) { this._error = error instanceof Error ? error.message : String( error ); }
			this.render();
			return;
		}
		if ( action === 'launch' ) return this._callbacks.launchRound?.( this._preview );
		if ( action === 'retry-archive' ) {
			this._busy = true;
			this.render();
			try {
				const retried = this._callbacks.retryArchive?.( slotId );
				if ( retried?.archiveError ) throw new Error( retried.archiveError );
				this._view = 'archive';
			} catch ( error ) { this._error = error instanceof Error ? error.message : String( error ); }
			this._busy = false;
			this.render();
			return;
		}
		if ( action === 'create' ) {
			this._busy = true;
			this.render();
			try {
				await this._callbacks.createCampaign?.( this._slotId, this._difficultyPreset ?? 'campaign-default' );
				this._view = 'season';
			} catch ( error ) { this._error = error instanceof Error ? error.message : String( error ); }
			this._busy = false;
			this.render();
			return;
		}
		if ( action === 'delete-slot' ) {
			if ( typeof window.confirm === 'function' && ! window.confirm( 'Delete this campaign save?' ) ) return;
			this._callbacks.deleteCampaign?.( slotId );
			this._slotId = null;
			this._view = 'hub';
			this.render();
			return;
		}
		if ( action === 'delete-archive' ) {
			if ( typeof window.confirm === 'function' && ! window.confirm( 'Delete this archived season?' ) ) return;
			this._callbacks.deleteArchiveEntry?.( button.getAttribute( 'data-id' ) );
			this.render();
		}
	}

	destroy() {
		this.root.remove();
	}
}
