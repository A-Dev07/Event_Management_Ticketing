import mongoose from 'mongoose';

/**
 * Saved events.
 *
 * One row per (user, event) rather than an array on the User document: an
 * array would grow unbounded inside a doc that's loaded on every
 * authenticated request, and it can't be indexed for "who wishlisted this
 * event" queries.
 */
const wishlistSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  },
  { timestamps: true },
);

// Makes the toggle idempotent — a double-tapped heart can't create two rows.
wishlistSchema.index({ user: 1, event: 1 }, { unique: true });

export default mongoose.model('Wishlist', wishlistSchema);
