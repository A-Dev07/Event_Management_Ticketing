/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║  SHARED FILE — see docs/TEAM.md                                  ║
 * ║  Barrel export for all Mongoose models. Uncomment your line when  ║
 * ║  you add a model; commit that one line on its own.                ║
 * ╚══════════════════════════════════════════════════════════════════╝
 *
 * Importing models from here rather than by path means a model can be moved
 * or renamed without touching every controller:
 *
 *   import { User, Event } from '../models/index.js';
 */

// ── BE1 ─────────────────────────────────────────────────────
export { default as User } from './User.js';
export { default as Category } from './Category.js';
export { default as Event } from './Event.js';
export { default as Review } from './Review.js';
export { default as Wishlist } from './Wishlist.js';
export { default as Notification } from './Notification.js';

// ── BE2 ─────────────────────────────────────────────────────
export { default as Booking } from './Booking.js';
export { default as Payment } from './Payment.js';
export { default as Coupon } from './Coupon.js';
