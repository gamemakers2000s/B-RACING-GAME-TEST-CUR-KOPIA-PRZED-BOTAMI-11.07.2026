function escapeHtml( value ) {
	return String( value )
		.replaceAll( '&', '&amp;' )
		.replaceAll( '<', '&lt;' )
		.replaceAll( '>', '&gt;' )
		.replaceAll( '"', '&quot;' )
		.replaceAll( "'", '&#039;' );
}

export class TrackMapLoadError extends Error {

	constructor( trackId, diagnostics ) {
		super( `Track "${ trackId }" is invalid.` );
		this.name = 'TrackMapLoadError';
		this.trackId = trackId;
		this.diagnostics = Array.isArray( diagnostics ) ? diagnostics : [];
	}

}

export function showTrackErrorScreen( error, doc = document ) {
	doc.getElementById( 'track-error-screen' )?.remove();
	const trackId = error?.trackId || 'unknown';
	const diagnostics = Array.isArray( error?.diagnostics ) ? error.diagnostics : [];
	const root = doc.createElement( 'main' );
	root.id = 'track-error-screen';
	root.className = 'track-error-screen';
	root.setAttribute( 'data-testid', 'track-error-screen' );
	const items = diagnostics.length
		? diagnostics.map( ( item ) => (
			`<li><code>${ escapeHtml( item.code || 'INVALID_TRACK' ) }</code>` +
			`<span>${ escapeHtml( item.message || 'The track is invalid.' ) }</span></li>`
		) ).join( '' )
		: '<li><code>INVALID_TRACK</code><span>The track could not be loaded.</span></li>';
	root.innerHTML =
		'<section class="track-error-screen__panel ui-panel" role="alert">' +
			'<p class="track-error-screen__eyebrow">CUSTOM TRACK ERROR</p>' +
			'<h1>Track needs repair</h1>' +
			`<p class="track-error-screen__lead">“${ escapeHtml( trackId ) }” was rejected before the world was built.</p>` +
			`<ul class="track-error-screen__list">${ items }</ul>` +
			'<div class="track-error-screen__actions">' +
				`<a class="track-error-screen__button" data-testid="edit-invalid-track" href="editor.html?track=${ encodeURIComponent( trackId ) }">Edit track</a>` +
				'<a class="track-error-screen__button is-secondary" data-testid="load-default-track" href="?track=default">Load default</a>' +
			'</div>' +
		'</section>';
	doc.body.appendChild( root );
	return root;
}
