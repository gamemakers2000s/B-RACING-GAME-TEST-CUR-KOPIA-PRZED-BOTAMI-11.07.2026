/**
 * Small accessible form primitives shared by the lobby screens.
 * No framework — DOM built with template strings + delegated events.
 */

/**
 * Segmented radio-style control (laps / opponents / difficulty).
 * Keyboard: arrows move selection, Home/End jump, focus stays in the group.
 *
 * @param {{
 *   label: string,
 *   icon?: string,
 *   testId: string,
 *   options: { value: string, label: string }[],
 *   value: string,
 *   disabled?: boolean,
 *   note?: string,
 *   onChange?: (value: string) => void,
 * }} config
 * @returns {{ root: HTMLElement, setValue(value: string): void, setDisabled(disabled: boolean, note?: string): void }}
 */
export function createSegmentedControl( config ) {
	const root = document.createElement( 'div' );
	root.className = 'lobby-field';
	root.innerHTML =
		`<span class="lobby-field__label">${ config.icon ?? '' }${ config.label }</span>` +
		`<div class="lobby-segmented" role="radiogroup" aria-label="${ config.label }" data-testid="${ config.testId }">` +
			config.options.map( ( option ) => (
				`<button type="button" class="lobby-segmented__btn" role="radio" ` +
					`aria-checked="${ String( option.value ) === config.value }" ` +
					`tabindex="${ String( option.value ) === config.value ? 0 : -1 }" ` +
					`data-value="${ option.value }" data-testid="${ config.testId }-${ option.value }">` +
					option.label +
				'</button>'
			) ).join( '' ) +
		'</div>' +
		`<span class="lobby-field__note" data-testid="${ config.testId }-note"${ config.note ? '' : ' hidden' }>${ config.note ?? '' }</span>`;

	const group = /** @type {HTMLElement} */ ( root.querySelector( '.lobby-segmented' ) );
	const noteEl = /** @type {HTMLElement} */ ( root.querySelector( '.lobby-field__note' ) );
	const buttons = [ ...root.querySelectorAll( '.lobby-segmented__btn' ) ].map(
		( el ) => /** @type {HTMLButtonElement} */ ( el ),
	);
	let value = config.value;

	const applyValue = ( next ) => {
		value = next;
		for ( const btn of buttons ) {
			const active = btn.getAttribute( 'data-value' ) === next;
			btn.setAttribute( 'aria-checked', String( active ) );
			btn.tabIndex = active ? 0 : -1;
		}
	};

	group.addEventListener( 'click', ( event ) => {
		const btn = /** @type {HTMLElement} */ ( event.target ).closest( '.lobby-segmented__btn' );
		if ( ! btn || group.getAttribute( 'aria-disabled' ) === 'true' ) return;
		const next = btn.getAttribute( 'data-value' );
		if ( ! next || next === value ) return;
		applyValue( next );
		config.onChange?.( next );
	} );

	group.addEventListener( 'keydown', ( event ) => {
		if ( group.getAttribute( 'aria-disabled' ) === 'true' ) return;
		const keys = [ 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End' ];
		if ( ! keys.includes( event.key ) ) return;
		event.preventDefault();
		const values = config.options.map( ( option ) => option.value );
		const index = values.indexOf( value );
		let nextIndex = index;
		if ( event.key === 'ArrowLeft' || event.key === 'ArrowUp' ) {
			nextIndex = ( index - 1 + values.length ) % values.length;
		} else if ( event.key === 'ArrowRight' || event.key === 'ArrowDown' ) {
			nextIndex = ( index + 1 ) % values.length;
		} else if ( event.key === 'Home' ) nextIndex = 0;
		else if ( event.key === 'End' ) nextIndex = values.length - 1;
		const next = values[ nextIndex ];
		if ( ! next || next === value ) return;
		applyValue( next );
		config.onChange?.( next );
		buttons[ nextIndex ]?.focus();
	} );

	if ( config.disabled ) {
		group.setAttribute( 'aria-disabled', 'true' );
		root.classList.add( 'is-disabled' );
	}

	return {
		root,
		setValue( next ) {
			applyValue( next );
		},
		setDisabled( disabled, note ) {
			group.setAttribute( 'aria-disabled', String( disabled ) );
			root.classList.toggle( 'is-disabled', disabled );
			for ( const btn of buttons ) btn.disabled = disabled;
			if ( noteEl ) {
				noteEl.textContent = note ?? '';
				noteEl.hidden = ! note;
			}
		},
	};
}
