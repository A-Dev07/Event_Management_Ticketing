import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, paginated, parsePagination } from '../utils/ApiResponse.js';
import { sendPasswordChangedEmail } from '../services/mail.service.js';
import { uploadImage, deleteImage } from '../services/cloudinary.service.js';
import { clearRefreshCookie } from '../utils/token.js';

/**
 * GET /api/users/profile
 */
export const getProfile = asyncHandler(async (req, res) => {
  return ok(res, { user: req.user.toJSON() });
});

/**
 * PUT /api/users/profile
 *
 * Accepts JSON, or multipart/form-data when an avatar is included.
 *
 * Only name, phone and avatar are assignable. The validator strips unknown
 * keys, so a body containing `role` or `isActive` cannot escalate privileges.
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone } = req.body;

  if (name !== undefined) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;

  if (req.file) {
    const user = await User.findById(req.user._id).select('+avatarPublicId');
    const previousId = user.avatarPublicId;

    const uploaded = await uploadImage(req.file.buffer, { folder: 'eventhub/avatars' });
    req.user.avatar = uploaded.url;
    req.user.avatarPublicId = uploaded.publicId;

    // Only after the new upload succeeds, so a failed replace leaves the
    // existing avatar intact.
    if (previousId) deleteImage(previousId).catch(() => {});
  }

  await req.user.save();

  return ok(res, { user: req.user.toJSON() }, 'Profile updated successfully');
});

/**
 * PUT /api/users/password
 *
 * Changing the password bumps tokenVersion via the model hook, which
 * invalidates every existing session — the point being that a user who
 * changes their password because they suspect compromise actually evicts
 * whoever else was signed in.
 */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');

  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.unauthorized('Current password is incorrect', {
      code: 'WRONG_PASSWORD',
      errors: [{ field: 'currentPassword', message: 'Incorrect password' }],
    });
  }

  if (currentPassword === newPassword) {
    throw ApiError.badRequest('New password must be different from the current one', {
      errors: [{ field: 'newPassword', message: 'Choose a different password' }],
    });
  }

  user.password = newPassword;
  await user.save();

  sendPasswordChangedEmail(user).catch(() => {});
  clearRefreshCookie(res);

  return ok(res, null, 'Password changed. Please log in again.');
});

/**
 * GET /api/users        (admin)
 */
export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });
  const { role, search, isActive } = req.query;

  const filter = {};
  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive;

  if (search) {
    // Escaped so a search for "a.b" isn't treated as a regex, and so a
    // pathological pattern can't be used to stall the database.
    const safe = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: safe, $options: 'i' } },
      { email: { $regex: safe, $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return paginated(res, users.map((u) => u.toJSON()), { page, limit, total });
});

/**
 * GET /api/users/:id    (admin)
 */
export const getUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  return ok(res, { user: user.toJSON() });
});

/**
 * PATCH /api/users/:id/status    (admin)
 */
export const updateUserStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body;

  // An admin locking themselves out would need database access to recover.
  if (req.params.id === req.user._id.toString()) {
    throw ApiError.badRequest('You cannot change your own account status');
  }

  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');

  user.isActive = isActive;
  // Deactivating must also kill live sessions, or the user keeps working
  // until their refresh token expires.
  if (!isActive) user.tokenVersion += 1;
  await user.save({ validateBeforeSave: false });

  return ok(
    res,
    { user: user.toJSON() },
    `Account ${isActive ? 'activated' : 'deactivated'} successfully`,
  );
});

/**
 * DELETE /api/users/:id    (admin)
 */
export const deleteUser = asyncHandler(async (req, res) => {
  if (req.params.id === req.user._id.toString()) {
    throw ApiError.badRequest('You cannot delete your own account');
  }

  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');

  /*
   * Deleting the last admin would leave the platform unadministrable.
   *
   * TODO(Module 5): also refuse to delete a user with confirmed future
   * bookings — those need cancelling and refunding first.
   */
  if (user.role === 'admin') {
    const adminCount = await User.countDocuments({ role: 'admin', isActive: true });
    if (adminCount <= 1) {
      throw ApiError.conflict('Cannot delete the only remaining admin account');
    }
  }

  await user.deleteOne();

  return ok(res, null, 'User deleted successfully');
});
