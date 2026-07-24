import mongoose from 'mongoose';
import slugify from 'slugify';

const STATUSES = ['pending', 'approved', 'rejected'];

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },

    slug: { type: String, unique: true, index: true },

    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [20, 'Description must be at least 20 characters'],
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },

    image: { type: String, default: null },
    // Cloudinary public_id, kept so the old asset can be destroyed when the
    // image is replaced. Without it, every edit orphans a file in the account.
    imagePublicId: { type: String, default: null, select: false },

    images: { type: [String], default: [] },

    location: { type: String, required: [true, 'Location is required'], trim: true },
    venue: { type: String, required: [true, 'Venue is required'], trim: true },

    // Exposed to the client exactly as documented in docs/API.md.
    coordinates: {
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 },
    },

    /*
     * GeoJSON mirror of `coordinates`, maintained by the pre-save hook below.
     * MongoDB's 2dsphere index requires [lng, lat] GeoJSON, but that ordering
     * is a well-known footgun — so the API keeps the readable {lat,lng} shape
     * and this field exists purely to power `?near=`.
     */
    geo: {
      type: { type: String, enum: ['Point'], default: undefined },
      coordinates: { type: [Number], default: undefined },
    },

    date: { type: Date, required: [true, 'Date is required'] },
    time: {
      type: String,
      required: [true, 'Time is required'],
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Time must be in HH:MM format'],
    },

    // Whole rupees — see the pricing note in docs/API.md.
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
      validate: { validator: Number.isInteger, message: 'Price must be a whole number' },
    },

    totalSeats: {
      type: Number,
      required: [true, 'Total seats is required'],
      min: [1, 'There must be at least 1 seat'],
    },

    /*
     * Decremented atomically at booking time (Module 5). Never compute
     * availability by counting bookings on read — that races and gets slow.
     */
    availableSeats: {
      type: Number,
      required: true,
      min: [0, 'Available seats cannot be negative'],
    },

    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    status: { type: String, enum: STATUSES, default: 'pending', index: true },
    rejectionReason: { type: String, trim: true, maxlength: 500 },

    // Denormalised from reviews (Module 11) so listings don't need a join.
    avgRating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },

    isFeatured: { type: Boolean, default: false },
    // Bookings counter, used by ?sort=-popularity.
    bookingCount: { type: Number, default: 0, min: 0 },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// ── Indexes ─────────────────────────────────────────────────
// Full-text search for ?search=. Title weighted above description so a title
// match ranks first.
eventSchema.index({ title: 'text', description: 'text' }, { weights: { title: 10, description: 2 } });

// The public listing always filters status + date and usually category.
eventSchema.index({ status: 1, date: 1 });
eventSchema.index({ category: 1, status: 1, date: 1 });
// Organizer dashboard listing.
eventSchema.index({ organizer: 1, createdAt: -1 });
// Powers ?near=lat,lng
eventSchema.index({ geo: '2dsphere' });

// ── Virtuals ────────────────────────────────────────────────
eventSchema.virtual('soldSeats').get(function () {
  return this.totalSeats - this.availableSeats;
});

eventSchema.virtual('isSoldOut').get(function () {
  return this.availableSeats === 0;
});

eventSchema.virtual('isFree').get(function () {
  return this.price === 0;
});

eventSchema.virtual('isPast').get(function () {
  return this.date < new Date();
});

// ── Hooks ───────────────────────────────────────────────────

/**
 * Unique slug from the title.
 *
 * Two events called "Summer Fest" would collide on the unique index, so a
 * short random suffix is appended when the base slug is taken.
 */
eventSchema.pre('validate', async function setSlug(next) {
  if (!this.isModified('title') && this.slug) return next();

  const base = slugify(this.title, { lower: true, strict: true }).slice(0, 80) || 'event';
  let candidate = base;

  // eslint-disable-next-line no-await-in-loop
  while (await this.constructor.exists({ slug: candidate, _id: { $ne: this._id } })) {
    candidate = `${base}-${Math.random().toString(36).slice(2, 7)}`;
  }

  this.slug = candidate;
  next();
});

/** Default availableSeats to totalSeats on creation. */
eventSchema.pre('validate', function initSeats(next) {
  if (this.isNew && this.availableSeats == null) {
    this.availableSeats = this.totalSeats;
  }
  next();
});

/** Keep the GeoJSON mirror in sync with the readable coordinates. */
eventSchema.pre('save', function syncGeo(next) {
  if (this.isModified('coordinates')) {
    const { lat, lng } = this.coordinates || {};
    if (typeof lat === 'number' && typeof lng === 'number') {
      this.geo = { type: 'Point', coordinates: [lng, lat] }; // GeoJSON is [lng, lat]
    } else {
      this.geo = undefined;
    }
  }
  next();
});

eventSchema.statics.STATUSES = STATUSES;

export default mongoose.model('Event', eventSchema);
