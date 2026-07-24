import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

const ROLES = ['user', 'organizer', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [60, 'Name cannot exceed 60 characters'],
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email'],
    },

    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      // Excluded from every query by default. Without this, a careless
      // `User.find()` in a controller ships password hashes to the client.
      // Use `.select('+password')` where you genuinely need it.
      select: false,
    },

    phone: {
      type: String,
      trim: true,
      match: [/^[0-9+\-\s()]{7,20}$/, 'Please provide a valid phone number'],
    },

    role: {
      type: String,
      enum: { values: ROLES, message: '{VALUE} is not a valid role' },
      default: 'user',
    },

    avatar: { type: String, default: null },
    // Cloudinary public_id, so a replaced avatar can be destroyed rather
    // than orphaned in the account.
    avatarPublicId: { type: String, default: null, select: false },

    isActive: { type: Boolean, default: true },

    /*
     * Bumped on logout and on password change. Refresh tokens embed the
     * version they were minted with, so incrementing this instantly
     * invalidates every outstanding refresh token for the account —
     * which is what makes "log out everywhere" work without a session table.
     */
    tokenVersion: { type: Number, default: 0 },

    // Only the SHA-256 hash is stored. If the database leaks, the hashes
    // can't be replayed as reset links.
    resetPasswordToken: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },

    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        // Belt and braces: even if something selects the password
        // explicitly, it never reaches a JSON response.
        delete ret.password;
        delete ret.resetPasswordToken;
        delete ret.resetPasswordExpires;
        delete ret.tokenVersion;
        delete ret.avatarPublicId;
        delete ret.__v;
        return ret;
      },
    },
  },
);

// Admin user lists filter and sort on these.
userSchema.index({ role: 1, createdAt: -1 });
userSchema.index({ name: 'text', email: 'text' });

/**
 * Hash the password whenever it changes.
 *
 * Guarded by isModified — without it, every profile update re-hashes the
 * already-hashed password and locks the user out of their own account.
 */
userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

/** Invalidate existing sessions when the password changes. */
userSchema.pre('save', function bumpTokenVersion(next) {
  if (this.isModified('password') && !this.isNew) {
    this.tokenVersion += 1;
  }
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

/**
 * Creates a password-reset token.
 * Returns the raw token for the email; stores only its hash.
 */
userSchema.methods.createPasswordResetToken = function createPasswordResetToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  this.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  this.resetPasswordExpires = Date.now() + 30 * 60 * 1000; // 30 minutes
  return rawToken;
};

/** Hashes an incoming reset token so it can be matched against storage. */
userSchema.statics.hashResetToken = (rawToken) =>
  crypto.createHash('sha256').update(rawToken).digest('hex');

userSchema.statics.ROLES = ROLES;

export default mongoose.model('User', userSchema);
