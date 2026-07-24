import Notification from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, paginated, parsePagination } from '../utils/ApiResponse.js';

/** GET /api/notifications   (auth) */
export const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });

  const filter = { user: req.user._id };
  if (req.query.unread === 'true') filter.read = false;

  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);

  return res.status(200).json({
    success: true,
    data: items,
    message: '',
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)), unread },
  });
});

/** PATCH /api/notifications/:id/read   (auth) */
export const markRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    // Scoped to the caller so one user can't mark another's as read.
    { _id: req.params.id, user: req.user._id },
    { $set: { read: true, readAt: new Date() } },
    { new: true },
  );

  if (!notification) throw ApiError.notFound('Notification not found');

  return ok(res, { notification }, 'Marked as read');
});

/** PATCH /api/notifications/read-all   (auth) */
export const markAllRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    { user: req.user._id, read: false },
    { $set: { read: true, readAt: new Date() } },
  );

  return ok(res, { updated: result.modifiedCount }, 'All notifications marked as read');
});

/** DELETE /api/notifications/:id   (auth) */
export const deleteNotification = asyncHandler(async (req, res) => {
  const deleted = await Notification.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!deleted) throw ApiError.notFound('Notification not found');

  return ok(res, null, 'Notification deleted');
});
