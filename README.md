# Confirm Logout for WooCommerce

A small WordPress plugin that asks "Do you want to log out?" before a customer is logged out, and then logs out in one click.

Without it, a slip of the finger on the Logout link signs the customer out at once. And on themes that print the logout link without WooCommerce's security token, the customer lands on a second page that asks "Are you sure you want to log out?" and has to click again. This plugin replaces both with one clean popup.

## What it does

- A click on any logout link (header account menu, My Account sidebar, the "Log out" line on the My Account dashboard, the toolbar's Log Out) opens a small confirm popup.
- **Log out** sends the logout request once. A second press does nothing.
- **Cancel**, the Esc key or a click outside keeps the customer signed in.
- Adds WooCommerce's logout token to logout links that a theme printed without one, so one click is enough.
- Accessible: a real dialog with a label and description, focus moves into the popup and back to the link, Tab stays inside, and motion is off for people who ask for reduced motion.
- Light: one small script and one small stylesheet, loaded only for signed-in visitors on front-end pages. No jQuery, no settings page, nothing saved in the database.
- Works with any theme. WooCommerce is optional: without it, the popup still covers WordPress's own logout link.

## Install

1. Download this repository as a zip (Code > Download ZIP).
2. In WordPress, go to Plugins > Add Plugin > Upload Plugin and choose the zip.
3. Activate. There is nothing to set up.

Requires WordPress 6.0 or newer and PHP 7.4 or newer.

## Tested

Seen working on a real site with WordPress 7.2 and WooCommerce 11.4.1, at desktop width: the popup opens from the My account logout link, Cancel keeps the visitor signed in, and Log out signs out in one click. Not yet checked at phone width or with a customer (non-admin) login.

## Customise

### Colours

The popup uses CSS variables, so a few lines in your theme are enough:

```css
#clfw {
	--clfw-accent: #007a5e;        /* icon and "Log out" button */
	--clfw-surface: #fff;          /* popup background */
	--clfw-text: #1f2937;
	--clfw-heading: #111827;
	--clfw-muted: #6b7280;
	--clfw-line: #e5e7eb;
	--clfw-radius: 14px;
	--clfw-button-radius: 8px;
}
```

Or set the accent colour from PHP:

```php
add_filter( 'clfw_accent_color', function () {
	return '#007a5e';
} );
```

### Texts

All texts are translatable (text domain `confirm-logout-for-woocommerce`). To change one directly:

```php
add_filter( 'clfw_strings', function ( $strings ) {
	$strings['message'] = 'Ready to leave? Your cart stays saved.';
	return $strings;
} );
```

Keys: `title`, `message`, `cancel`, `confirm`, `working`. Texts are printed as plain text, never as HTML.

### Where it runs

```php
// Example: no popup for administrators.
add_filter( 'clfw_enabled', function ( $enabled ) {
	return $enabled && ! current_user_can( 'manage_options' );
} );

// Leave logout links exactly as the theme printed them.
add_filter( 'clfw_add_logout_nonce', '__return_false' );
```

### JavaScript

- `window.clfw.open( url )` and `window.clfw.close()` open and close the popup from your own code.
- Just before the page leaves, the script fires a cancelable `clfw:logout` event on `document`, with the logout address in `event.detail.url`.

## Development

The plugin itself has no build step. The tests cover the popup's behaviour in a simulated browser:

```
npm install
npm test
```

## Licence

GPL version 2 or later. See [LICENSE](LICENSE).
