<?php
/**
 * Plugin Name:       Confirm Logout for WooCommerce
 * Description:       Shows a small, accessible "Confirm logout" popup before a customer is logged out, then logs out in one click. Works with any theme, with or without WooCommerce.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            Sheeraz Ahmad
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       confirm-logout-for-woocommerce
 *
 * @package ConfirmLogoutForWooCommerce
 */

defined( 'ABSPATH' ) || exit;

define( 'CLFW_VERSION', '1.0.0' );
define( 'CLFW_FILE', __FILE__ );

require_once __DIR__ . '/includes/class-clfw-plugin.php';

CLFW_Plugin::init();
