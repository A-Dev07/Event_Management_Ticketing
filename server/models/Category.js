import mongoose from 'mongoose';
import slugify from 'slugify';

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      unique: true,
      trim: true,
      maxlength: [40, 'Category name cannot exceed 40 characters'],
    },

    // URL-facing identifier. The events filter uses ?category=music rather
    // than an ObjectId, so links stay readable and shareable.
    slug: { type: String, unique: true, index: true },

    description: { type: String, trim: true, maxlength: 200 },

    // react-icons name, resolved on the client (e.g. 'FiMusic').
    icon: { type: String, default: 'FiTag' },

    // Tailwind gradient classes for the category card.
    color: { type: String, default: 'from-brand-500 to-accent-500' },

    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

categorySchema.pre('validate', function setSlug(next) {
  if (this.isModified('name') || !this.slug) {
    this.slug = slugify(this.name, { lower: true, strict: true });
  }
  next();
});

export default mongoose.model('Category', categorySchema);
