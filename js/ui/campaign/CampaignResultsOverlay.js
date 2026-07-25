function escapeHtml( value ) {
	return String( value ?? '' )
		.replaceAll( '&', '&amp;' )
		.replaceAll( '<', '&lt;' )
		.replaceAll( '>', '&gt;' )
		.replaceAll( '"', '&quot;' )
		.replaceAll( "'", '&#039;' );
}

export class CampaignResultsOverlay {
	constructor( options = {} ) {
		this._onContinue = options.onContinue ?? null;
		this._onRetryArchive = options.onRetryArchive ?? null;
		document.getElementById( 'campaign-results' )?.remove();
		const root = document.createElement( 'div' );
		root.id = 'campaign-results';
		root.className = 'campaign-results';
		root.hidden = true;
		root.addEventListener( 'click', ( event ) => {
			const action = event.target instanceof Element
				? event.target.closest( '[data-campaign-result-action]' )?.getAttribute( 'data-campaign-result-action' )
				: null;
			if ( action === 'continue' ) this._onContinue?.( this._result );
			if ( action === 'retry-archive' ) this._onRetryArchive?.( this._result );
		} );
		document.body.appendChild( root );
		this.root = root;
		this._result = null;
	}

	show( result ) {
		this._result = result;
		const final = result.isFinal === true;
		const rows = result.classification.map( ( row ) =>
			`<li${ row.driverId === 0 ? ' class="is-player"' : '' }><b>P${ row.position }</b><span>${ escapeHtml( row.label ) }</span><em>+${ row.points } pts</em><small>${ escapeHtml( row.finishStatus ) }</small></li>`,
		).join( '' );
		const archiveAlert = result.archiveError
			? `<div class="campaign-alert" role="alert">Archive failed: ${ escapeHtml( result.archiveError ) }</div><button type="button" class="campaign-secondary" data-campaign-result-action="retry-archive">Retry archive</button>`
			: '';
		this.root.setAttribute( 'data-testid', final ? 'campaign-final-results' : 'campaign-round-results' );
		this.root.innerHTML =
			'<div class="campaign-results__panel ui-panel" role="dialog" aria-modal="true" aria-label="Campaign result">' +
				`<span class="campaign-kicker">${ final ? 'Season complete' : `Round ${ result.roundIndex + 1 } complete` }</span>` +
				`<h2>${ final ? `${ escapeHtml( result.medal ?? 'Season' ) } medal` : `Finished P${ result.playerPosition }` }</h2>` +
				`<ol>${ rows }</ol>` +
				archiveAlert +
				`<button type="button" class="campaign-primary" data-campaign-result-action="continue">${ final ? 'Open archive' : 'Season overview' }</button>` +
			'</div>';
		this.root.hidden = false;
	}

	hide() {
		this.root.hidden = true;
		this._result = null;
	}

	isVisible() {
		return ! this.root.hidden;
	}

	destroy() {
		this.root.remove();
		this._result = null;
	}
}
