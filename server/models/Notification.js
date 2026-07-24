import mongoose from 'mongoose';

const TYPES = [
  'booking_confirmed',
  'booking_cancelled',
  'event_approved',
  'event_rejected',
  'event_reminder',
  'payment_failed',
  'refund_issued',
  'system',
];

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    type: { type: String, enum: TYPES, default: 'system' },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 500 },

    /** Where clicking the notification should take the user. */
    link: { type: String, default: null },

    read: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Drives the notification list and the unread badge.
notificationSchema.index({ user: 1, read: 1, createdAt: -1 });

/*
 * Auto-delete after 90 days.
 *
 * Notifications are ephemeral by nature, and without a TTL this collection
 * grows forever — it would end up the largest in the database while holding
 * nothing anyone will ever read.
 */
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

/**
 * Creates a notification without ever throwing.
 *
 * Notifications are a side effect of some more important action — confirming
 * a booking, approving an event. A failure here must never fail that action.
 */
notificationSchema.statics.notify = async function notify(payload) {
  try {
    return await this.create(payload);
  } catch (err) {
    console.error('Could not create notification:', err.message);
    return null;
  }
};

notificationSchema.statics.TYPES = TYPES;

export default mongoose.model('Notification', notificationSchema);
