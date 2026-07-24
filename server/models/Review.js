import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    rating: {
      type: Number,
      required: [true, 'A rating is required'],
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
      validate: { validator: Number.isInteger, message: 'Rating must be a whole number' },
    },

    comment: { type: String, trim: true, maxlength: [1000, 'Review cannot exceed 1000 characters'] },

    /** Set when the reviewer actually attended (their ticket was scanned). */
    verifiedAttendee: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// One review per person per event — enforced by the database, not just the
// controller, so a double-submitted form can't create two.
reviewSchema.index({ event: 1, user: 1 }, { unique: true });
reviewSchema.index({ event: 1, createdAt: -1 });

/**
 * Recomputes the event's cached rating.
 *
 * Event.avgRating and reviewCount are denormalised so the listing grid can
 * show ratings without joining reviews for every card. That means they have
 * to be recalculated whenever reviews change — this is the single place that
 * happens, called from the post-save and post-delete hooks below.
 */
reviewSchema.statics.syncEventRating = async function syncEventRating(eventId) {
  const [stats] = await this.aggregate([
    { $match: { event: eventId } },
    { $group: { _id: '$event', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);

  await mongoose.model('Event').findByIdAndUpdate(eventId, {
    avgRating: stats ? Number(stats.avg.toFixed(2)) : 0,
    reviewCount: stats ? stats.count : 0,
  });
};

reviewSchema.post('save', function afterSave() {
  this.constructor.syncEventRating(this.event).catch((err) =>
    console.error('Could not sync event rating:', err.message),
  );
});

// `deleteOne` on a document fires this; the query middleware has no document,
// which is why the event id is read from `this` here.
reviewSchema.post('deleteOne', { document: true, query: false }, function afterDelete() {
  this.constructor.syncEventRating(this.event).catch((err) =>
    console.error('Could not sync event rating:', err.message),
  );
});

export default mongoose.model('Review', reviewSchema);
