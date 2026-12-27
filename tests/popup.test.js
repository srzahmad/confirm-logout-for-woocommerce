'use strict';

const test = require( 'node:test' );
const assert = require( 'node:assert/strict' );
const fs = require( 'node:fs' );
const path = require( 'node:path' );
const { JSDOM, VirtualConsole } = require( 'jsdom' );

const SCRIPT = fs.readFileSync( path.join( __dirname, '..', 'assets', 'confirm-logout.js' ), 'utf8' );
const SITE = 'https://shop.example';

function setup( config ) {
	const dom = new JSDOM(
		'<!doctype html><html><body>' +
			'<a id="wc" href="/my-account/customer-logout/">Logout</a>' +
			'<a id="wc-nonce" href="/my-account/customer-logout/?_wpnonce=theme123">Logout</a>' +
			'<a id="wc-plain" href="/?page_id=9&customer-logout">Logout</a>' +
			'<a id="wp" href="/wp-login.php?action=logout">Log Out</a>' +
			'<a id="login" href="/wp-login.php">Log in</a>' +
			'<a id="other" href="https://other.example/my-account/customer-logout/">Elsewhere</a>' +
			'<a id="shop" href="/shop/">Shop</a>' +
			'</body></html>',
		// The silent console hides jsdom's "navigation is not implemented" note for links the script leaves alone.
		{ url: SITE + '/my-account/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: new VirtualConsole() }
	);
	const { window } = dom;
	window.clfwConfig = Object.assign(
		{
			endpoint: 'customer-logout',
			nonces: { wc: 'wcnonce', wp: 'wpnonce' },
			strings: { title: 'Confirm logout', message: 'Do you want to log out of your Example Shop account?', cancel: 'Cancel', confirm: 'Log out', working: 'Logging out…' },
		},
		config || {}
	);
	const urls = [];
	// Stop the real navigation and record where the script wanted to go.
	window.document.addEventListener( 'clfw:logout', ( event ) => {
		urls.push( event.detail.url );
		event.preventDefault();
	} );
	window.eval( SCRIPT );
	const click = ( id ) => {
		const event = new window.MouseEvent( 'click', { bubbles: true, cancelable: true, button: 0 } );
		window.document.getElementById( id ).dispatchEvent( event );
		return event;
	};
	const popup = () => window.document.getElementById( 'clfw' );
	const isOpen = () => !! popup() && ! popup().hidden;
	return { window, document: window.document, urls, click, popup, isOpen };
}

test( 'a WooCommerce logout link opens the popup and does not navigate', () => {
	const t = setup();
	const event = t.click( 'wc' );
	assert.equal( event.defaultPrevented, true );
	assert.equal( t.isOpen(), true );
	assert.equal( t.document.documentElement.classList.contains( 'clfw-open' ), true );
	assert.equal( t.document.activeElement.className, 'clfw-button clfw-confirm' );
	assert.deepEqual( t.urls, [] );
} );

test( 'Cancel closes the popup and gives focus back to the link', () => {
	const t = setup();
	t.click( 'wc' );
	t.popup().querySelector( '.clfw-cancel' ).click();
	assert.equal( t.isOpen(), false );
	assert.equal( t.document.activeElement.id, 'wc' );
	assert.deepEqual( t.urls, [] );
} );

test( 'Esc and a click outside close the popup', () => {
	const t = setup();
	t.click( 'wc' );
	t.popup().dispatchEvent( new t.window.KeyboardEvent( 'keydown', { key: 'Escape', bubbles: true, cancelable: true } ) );
	assert.equal( t.isOpen(), false );
	t.click( 'wc' );
	t.popup().querySelector( '.clfw-backdrop' ).click();
	assert.equal( t.isOpen(), false );
} );

test( 'Tab stays inside the popup', () => {
	const t = setup();
	t.click( 'wc' );
	t.popup().dispatchEvent( new t.window.KeyboardEvent( 'keydown', { key: 'Tab', bubbles: true, cancelable: true } ) );
	assert.equal( t.document.activeElement.className, 'clfw-button clfw-cancel' );
	t.popup().dispatchEvent( new t.window.KeyboardEvent( 'keydown', { key: 'Tab', bubbles: true, cancelable: true } ) );
	assert.equal( t.document.activeElement.className, 'clfw-button clfw-confirm' );
} );

test( 'Log out sends one request, with the token added when the link had none', () => {
	const t = setup();
	t.click( 'wc' );
	const confirm = t.popup().querySelector( '.clfw-confirm' );
	confirm.click();
	confirm.click();
	assert.deepEqual( t.urls, [ SITE + '/my-account/customer-logout/?_wpnonce=wcnonce' ] );
	assert.equal( confirm.disabled, true );
	assert.equal( confirm.textContent, 'Logging out…' );
	// While the request is on its way the popup cannot be closed or opened again.
	t.popup().querySelector( '.clfw-backdrop' ).click();
	assert.equal( t.isOpen(), true );
} );

test( 'a token printed by the theme is kept', () => {
	const t = setup();
	t.click( 'wc-nonce' );
	t.popup().querySelector( '.clfw-confirm' ).click();
	assert.deepEqual( t.urls, [ SITE + '/my-account/customer-logout/?_wpnonce=theme123' ] );
} );

test( 'the wp-login.php logout link and plain permalinks are recognised', () => {
	let t = setup();
	t.click( 'wp' );
	t.popup().querySelector( '.clfw-confirm' ).click();
	assert.deepEqual( t.urls, [ SITE + '/wp-login.php?action=logout&_wpnonce=wpnonce' ] );

	t = setup();
	t.click( 'wc-plain' );
	assert.equal( t.isOpen(), true );
} );

test( 'other links are left alone', () => {
	const t = setup();
	for ( const id of [ 'login', 'other', 'shop' ] ) {
		const event = t.click( id );
		assert.equal( event.defaultPrevented, false, id );
		assert.equal( t.isOpen(), false, id );
	}
} );

test( 'without WooCommerce only the wp-login.php link is handled', () => {
	const t = setup( { endpoint: '' } );
	assert.equal( t.click( 'wc' ).defaultPrevented, false );
	assert.equal( t.click( 'wp' ).defaultPrevented, true );
} );

test( 'texts are printed as plain text, never as HTML', () => {
	const t = setup( { strings: { title: 'Confirm logout', message: 'Bye <img src=x onerror=alert(1)>', cancel: 'Cancel', confirm: 'Log out', working: '…' } } );
	t.click( 'wc' );
	assert.equal( t.popup().querySelector( '.clfw-message img' ), null );
	assert.equal( t.popup().querySelector( '.clfw-message' ).textContent, 'Bye <img src=x onerror=alert(1)>' );
} );

test( 'reset makes the popup usable again after the back button', () => {
	const t = setup();
	t.click( 'wc' );
	t.popup().querySelector( '.clfw-confirm' ).click();
	t.window.clfw.reset();
	assert.equal( t.isOpen(), false );
	t.click( 'wc' );
	assert.equal( t.isOpen(), true );
	assert.equal( t.popup().querySelector( '.clfw-confirm' ).textContent, 'Log out' );
} );
