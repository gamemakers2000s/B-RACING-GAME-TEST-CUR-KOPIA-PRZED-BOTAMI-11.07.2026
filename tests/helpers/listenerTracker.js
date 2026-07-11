/** Injected before game boot to count active window listeners for lifecycle tests. */
export const LISTENER_TRACKER_INIT = () => {
	const active = { keydown: 0, keyup: 0, blur: 0 };

	const origAdd = EventTarget.prototype.addEventListener;
	const origRemove = EventTarget.prototype.removeEventListener;

	EventTarget.prototype.addEventListener = function ( type, listener, options ) {
		if ( this === window && type in active ) {
			active[ type ] ++;
		}
		return origAdd.call( this, type, listener, options );
	};

	EventTarget.prototype.removeEventListener = function ( type, listener, options ) {
		if ( this === window && type in active ) {
			active[ type ] --;
		}
		return origRemove.call( this, type, listener, options );
	};

	window.__LISTENER_COUNTS__ = () => ( { ...active } );
};
