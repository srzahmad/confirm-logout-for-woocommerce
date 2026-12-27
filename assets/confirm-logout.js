/**
 * Confirm Logout for WooCommerce.
 *
 * A click on any logout link first opens a small confirm popup. "Log out" sends the logout request once;
 * "Cancel", the Esc key or a click outside keeps the visitor signed in.
 *
 * Config comes from PHP in window.clfwConfig: { endpoint, nonces: { wc, wp }, strings }.
 * Before leaving the page the script fires a cancelable "clfw:logout" event on document, with detail.url.
 */
( function () {
	'use strict';

	if ( window.clfw ) {
		return;
	}

	var cfg = window.clfwConfig || {};
	var endpoint = cfg.endpoint || '';
	var nonces = cfg.nonces || {};
	var strings = cfg.strings || {};
	var text = {
		title: strings.title || 'Confirm logout',
		message: strings.message || 'Do you want to log out of your account?',
		cancel: strings.cancel || 'Cancel',
		confirm: strings.confirm || 'Log out',
		working: strings.working || 'Logging out\u2026',
	};
	var ICON =
		'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
		'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>';

	var root = null;
	var confirmButton = null;
	var cancelButton = null;
	var pending = null;
	var leaving = false;
	var lastFocus = null;

	/**
	 * Which kind of logout link this is: 'wc' (WooCommerce endpoint), 'wp' (wp-login.php) or '' (not a logout link).
	 */
	function logoutType( link ) {
		var url;
		var href = link && link.getAttribute ? link.getAttribute( 'href' ) : '';
		if ( ! href || href.charAt( 0 ) === '#' ) {
			return '';
		}
		try {
			url = new URL( link.href, window.location.href );
		} catch ( e ) {
			return '';
		}
		if ( url.origin !== window.location.origin ) {
			return '';
		}
		if ( /\/wp-login\.php$/.test( url.pathname ) && url.searchParams.get( 'action' ) === 'logout' ) {
			return 'wp';
		}
		if ( endpoint && ( url.pathname.split( '/' ).indexOf( endpoint ) !== -1 || url.searchParams.has( endpoint ) ) ) {
			return 'wc';
		}
		return '';
	}

	/** Adds the logout token when the theme printed the link without one. */
	function withNonce( href, type ) {
		var url;
		try {
			url = new URL( href, window.location.href );
		} catch ( e ) {
			return href;
		}
		if ( ! url.searchParams.get( '_wpnonce' ) && nonces[ type ] ) {
			url.searchParams.set( '_wpnonce', nonces[ type ] );
		}
		return url.toString();
	}

	function make( tag, className, content ) {
		var node = document.createElement( tag );
		if ( className ) {
			node.className = className;
		}
		if ( content ) {
			node.textContent = content;
		}
		return node;
	}

	function build() {
		var backdrop = make( 'div', 'clfw-backdrop' );
		var card = make( 'div', 'clfw-card' );
		var icon = make( 'div', 'clfw-icon' );
		var title = make( 'h2', 'clfw-title', text.title );
		var message = make( 'p', 'clfw-message', text.message );
		var buttons = make( 'div', 'clfw-buttons' );

		root = make( 'div' );
		root.id = 'clfw';
		root.hidden = true;

		backdrop.setAttribute( 'data-clfw', 'cancel' );
		card.setAttribute( 'role', 'dialog' );
		card.setAttribute( 'aria-modal', 'true' );
		card.setAttribute( 'aria-labelledby', 'clfw-title' );
		card.setAttribute( 'aria-describedby', 'clfw-message' );
		icon.setAttribute( 'aria-hidden', 'true' );
		icon.innerHTML = ICON;
		title.id = 'clfw-title';
		message.id = 'clfw-message';

		cancelButton = make( 'button', 'clfw-button clfw-cancel', text.cancel );
		cancelButton.type = 'button';
		cancelButton.setAttribute( 'data-clfw', 'cancel' );
		confirmButton = make( 'button', 'clfw-button clfw-confirm', text.confirm );
		confirmButton.type = 'button';
		confirmButton.setAttribute( 'data-clfw', 'confirm' );

		buttons.appendChild( cancelButton );
		buttons.appendChild( confirmButton );
		card.appendChild( icon );
		card.appendChild( title );
		card.appendChild( message );
		card.appendChild( buttons );
		root.appendChild( backdrop );
		root.appendChild( card );
		document.body.appendChild( root );

		root.addEventListener( 'click', function ( event ) {
			var target = event.target && event.target.closest ? event.target.closest( '[data-clfw]' ) : null;
			if ( ! target ) {
				return;
			}
			if ( target.getAttribute( 'data-clfw' ) === 'confirm' ) {
				go();
			} else {
				close();
			}
		} );

		root.addEventListener( 'keydown', function ( event ) {
			if ( event.key === 'Escape' || event.key === 'Esc' ) {
				event.preventDefault();
				close();
				return;
			}
			// Keep the Tab key inside the popup: it has 2 buttons.
			if ( event.key === 'Tab' ) {
				event.preventDefault();
				if ( document.activeElement === confirmButton ) {
					cancelButton.focus();
				} else {
					confirmButton.focus();
				}
			}
		} );
	}

	function open( href, from ) {
		if ( leaving || ! href ) {
			return;
		}
		if ( ! root ) {
			build();
		}
		pending = href;
		lastFocus = from || document.activeElement;
		root.hidden = false;
		document.documentElement.classList.add( 'clfw-open' );
		( window.requestAnimationFrame || window.setTimeout )( function () {
			if ( root && ! root.hidden ) {
				root.classList.add( 'is-in' );
			}
		} );
		try {
			confirmButton.focus();
		} catch ( e ) {}
	}

	function close() {
		if ( ! root || leaving ) {
			return;
		}
		root.classList.remove( 'is-in' );
		root.hidden = true;
		document.documentElement.classList.remove( 'clfw-open' );
		pending = null;
		if ( lastFocus && lastFocus.focus ) {
			try {
				lastFocus.focus();
			} catch ( e ) {}
		}
		lastFocus = null;
	}

	/** Sends the logout request once: a second press does nothing. */
	function go() {
		var event;
		if ( leaving || ! pending ) {
			return;
		}
		leaving = true;
		confirmButton.disabled = true;
		cancelButton.disabled = true;
		confirmButton.textContent = text.working;

		event = new window.CustomEvent( 'clfw:logout', { cancelable: true, detail: { url: pending } } );
		if ( document.dispatchEvent( event ) ) {
			window.location.assign( pending );
		}
	}

	function reset() {
		leaving = false;
		if ( root ) {
			confirmButton.disabled = false;
			cancelButton.disabled = false;
			confirmButton.textContent = text.confirm;
			close();
		}
	}

	function onClick( event ) {
		var link;
		var type;
		// Left click, or a middle click that would open the logout link in a new tab.
		if ( event.type === 'click' ? event.button && event.button !== 0 : event.button !== 1 ) {
			return;
		}
		link = event.target && event.target.closest ? event.target.closest( 'a[href]' ) : null;
		type = link ? logoutType( link ) : '';
		if ( ! type ) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		open( withNonce( link.href, type ), link );
	}

	document.addEventListener( 'click', onClick, true );
	document.addEventListener( 'auxclick', onClick, true );

	// Back button after a logout that did not finish: show a fresh popup state.
	window.addEventListener( 'pageshow', function ( event ) {
		if ( event.persisted ) {
			reset();
		}
	} );

	window.clfw = { open: open, close: close, reset: reset };
} )();
