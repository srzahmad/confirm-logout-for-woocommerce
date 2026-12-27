<?php
/**
 * Confirm logout popup: loads the popup for signed-in visitors and makes the logout link work in one click.
 *
 * @package ConfirmLogoutForWooCommerce
 */

defined( 'ABSPATH' ) || exit;

/**
 * The whole plugin. It stores nothing in the database.
 */
final class CLFW_Plugin {

	const HANDLE = 'clfw-confirm-logout';

	/**
	 * Hooks.
	 */
	public static function init() {
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'enqueue' ), 20 );
		add_filter( 'woocommerce_get_endpoint_url', array( __CLASS__, 'add_logout_nonce' ), 20, 3 );
	}

	/**
	 * The popup is loaded on front-end pages, for signed-in visitors only.
	 *
	 * @return bool
	 */
	public static function is_enabled() {
		$enabled = ! is_admin() && is_user_logged_in();

		/**
		 * Switch the popup on or off, for example on some pages or for some roles.
		 *
		 * @param bool $enabled True on front-end pages for signed-in visitors.
		 */
		return (bool) apply_filters( 'clfw_enabled', $enabled );
	}

	/**
	 * WooCommerce's logout endpoint slug (WooCommerce > Settings > Advanced). Empty when WooCommerce is not active.
	 *
	 * @return string
	 */
	public static function logout_endpoint() {
		if ( ! class_exists( 'WooCommerce' ) ) {
			return '';
		}
		$endpoint = (string) get_option( 'woocommerce_logout_endpoint', 'customer-logout' );
		return '' === $endpoint ? 'customer-logout' : $endpoint;
	}

	/**
	 * The popup's texts.
	 *
	 * @return array<string,string>
	 */
	public static function strings() {
		$site = trim( wp_specialchars_decode( (string) get_bloginfo( 'name' ), ENT_QUOTES ) );

		if ( '' === $site ) {
			$message = __( 'Do you want to log out of your account?', 'confirm-logout-for-woocommerce' );
		} else {
			/* translators: %s: site name. */
			$message = sprintf( __( 'Do you want to log out of your %s account?', 'confirm-logout-for-woocommerce' ), $site );
		}

		$strings = array(
			'title'   => __( 'Confirm logout', 'confirm-logout-for-woocommerce' ),
			'message' => $message,
			'cancel'  => __( 'Cancel', 'confirm-logout-for-woocommerce' ),
			'confirm' => __( 'Log out', 'confirm-logout-for-woocommerce' ),
			'working' => __( 'Logging out…', 'confirm-logout-for-woocommerce' ),
		);

		/**
		 * Change the popup's texts. They are printed as plain text, never as HTML.
		 *
		 * @param array<string,string> $strings Keys: title, message, cancel, confirm, working.
		 */
		$filtered = apply_filters( 'clfw_strings', $strings );

		return is_array( $filtered ) ? array_merge( $strings, array_map( 'strval', $filtered ) ) : $strings;
	}

	/**
	 * Loads the popup's stylesheet and script.
	 */
	public static function enqueue() {
		if ( ! self::is_enabled() ) {
			return;
		}

		$base = plugin_dir_url( CLFW_FILE );

		wp_enqueue_style( self::HANDLE, $base . 'assets/confirm-logout.css', array(), CLFW_VERSION );
		wp_enqueue_script( self::HANDLE, $base . 'assets/confirm-logout.js', array(), CLFW_VERSION, true );

		$config = array(
			'endpoint' => self::logout_endpoint(),
			// Added to a logout link that a theme printed without its token, so "Log out" in the popup is enough.
			'nonces'   => array(
				'wc' => wp_create_nonce( 'customer-logout' ),
				'wp' => wp_create_nonce( 'log-out' ),
			),
			'strings'  => self::strings(),
		);
		wp_add_inline_script( self::HANDLE, 'window.clfwConfig = ' . wp_json_encode( $config ) . ';', 'before' );

		/**
		 * Colour of the popup's icon and "Log out" button, as a hex colour such as #007a5e.
		 *
		 * @param string $color Empty keeps the stylesheet's default.
		 */
		$accent = sanitize_hex_color( (string) apply_filters( 'clfw_accent_color', '' ) );
		if ( $accent ) {
			wp_add_inline_style( self::HANDLE, '#clfw{--clfw-accent:' . $accent . '}' );
		}
	}

	/**
	 * Adds WooCommerce's logout token to a logout link that has none.
	 *
	 * Some themes build the logout link with wc_get_endpoint_url() and not wc_logout_url(). Such a link has no
	 * token, so WooCommerce does not log out and only asks "Are you sure you want to log out?" on a second page.
	 *
	 * @param string $url      Endpoint URL.
	 * @param string $endpoint Endpoint slug.
	 * @param string $value    Endpoint value.
	 * @return string
	 */
	public static function add_logout_nonce( $url, $endpoint = '', $value = '' ) {
		if ( '' !== (string) $value || ! is_string( $url ) || '' === $url || is_admin() || ! is_user_logged_in() ) {
			return $url;
		}

		$logout = self::logout_endpoint();
		if ( '' === $logout || ( $endpoint !== $logout && 'customer-logout' !== $endpoint ) ) {
			return $url;
		}

		if ( false !== strpos( $url, '_wpnonce=' ) ) {
			return $url;
		}

		/**
		 * Return false to leave logout links as the theme printed them.
		 *
		 * @param bool $add True to add the token.
		 */
		if ( ! apply_filters( 'clfw_add_logout_nonce', true ) ) {
			return $url;
		}

		return add_query_arg( '_wpnonce', wp_create_nonce( 'customer-logout' ), $url );
	}
}
