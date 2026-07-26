const svg = ( body, className = 'ui-icon' ) =>
	`<svg class="${ className }" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ body }</svg>`;

export const UI_ICONS = Object.freeze( {
	flag: svg( '<path d="M5 21V4m1 1h10l-2 3 2 3H6" />' ),
	pin: svg( '<path d="M12 22s7-7.2 7-13A7 7 0 1 0 5 9c0 5.8 7 13 7 13Z"/><circle cx="12" cy="9" r="2.4"/>' ),
	laps: svg( '<path d="M7 7h10l-2.5-2.5M17 17H7l2.5 2.5"/><path d="M19 8.5A7 7 0 0 1 17 17M5 15.5A7 7 0 0 1 7 7"/>' ),
	opponents: svg( '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.3"/><path d="M3.5 19c.4-4 2.2-6 5.5-6s5.1 2 5.5 6M14 14c3.7-.6 5.7 1 6.2 4.5"/>' ),
	difficulty: svg( '<path d="M5 20v-4m5 4v-8m5 8V8m5 12V4"/>' ),
	trophy: svg( '<path d="M8 4h8v4c0 4-1.8 6-4 6s-4-2-4-6V4Z"/><path d="M8 6H5v2c0 2 1 3 3 3m8-5h3v2c0 2-1 3-3 3M12 14v4m-4 2h8"/>' ),
	timer: svg( '<circle cx="12" cy="13" r="8"/><path d="M12 13V8m-3-6h6m-3 3V2"/>' ),
	helmet: svg( '<path d="M4 14a8 8 0 0 1 16 0v3H9l-3 3H4v-6Z"/><path d="M13 8c2 1 3.3 3 3.5 6H9"/>' ),
	quick: svg( '<circle cx="12" cy="13" r="8"/><path d="M14 6h-4m2 0V3m6 4 2-2M13 9l-4 5h4l-2 4 5-6h-4l1-3Z"/>' ),
	shuffle: svg( '<path d="M4 7h3c4 0 5 10 9 10h4m-3-3 3 3-3 3M4 17h3c1.6 0 2.7-1.6 3.7-3.5M17 4l3 3-3 3m3-3h-4c-1.6 0-2.7 1.6-3.7 3.5"/>' ),
	arrowLeft: svg( '<path d="m15 5-7 7 7 7"/>' ),
	arrowRight: svg( '<path d="m9 5 7 7-7 7"/>' ),
	chevronDown: svg( '<path d="m5 9 7 7 7-7"/>' ),
	close: svg( '<path d="M5 5l14 14M19 5 5 19"/>' ),
	check: svg( '<path d="m5 12 4 4L19 6"/>' ),
	play: svg( '<path d="m8 5 11 7-11 7V5Z"/>' ),
} );
