import Category from '../models/Category.js';
import Event from '../models/Event.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/ApiResponse.js';

/**
 * GET /api/categories   (public)
 *
 * `?withCounts=true` adds the number of approved upcoming events in each
 * category, for the "Popular Categories" section on the home page.
 */
export const listCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ name: 1 }).lean();

  if (req.query.withCounts !== 'true') {
    return ok(res, { categories });
  }

  /*
   * One grouped aggregation rather than a count per category — the N+1
   * version issues 14 queries to render a single section.
   */
  const counts = await Event.aggregate([
    { $match: { status: 'approved', date: { $gte: new Date() } } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  return ok(res, {
    categories: categories.map((c) => ({ ...c, eventCount: countMap.get(String(c._id)) ?? 0 })),
  });
});

/**
 * POST /api/categories   (admin)
 */
export const createCategory = asyncHandler(async (req, res) => {
  const { name, description, icon, color } = req.body;

  if (await Category.exists({ name })) {
    throw ApiError.conflict('That category already exists', { code: 'CATEGORY_EXISTS' });
  }

  const category = await Category.create({ name, description, icon, color });
  return created(res, { category }, 'Category created successfully');
});

/**
 * PUT /api/categories/:id   (admin)
 */
export const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');

  Object.assign(category, req.body);
  await category.save();

  return ok(res, { category }, 'Category updated successfully');
});

/**
 * DELETE /api/categories/:id   (admin)
 *
 * Blocked while events reference it — deleting would leave those events
 * pointing at a category that no longer exists, and every listing that
 * populates it would render blanks.
 */
export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');

  const inUse = await Event.countDocuments({ category: category._id });
  if (inUse > 0) {
    throw ApiError.conflict(
      `Cannot delete: ${inUse} event(s) use this category. Reassign them first.`,
      { code: 'CATEGORY_IN_USE' },
    );
  }

  await category.deleteOne();
  return ok(res, null, 'Category deleted successfully');
});
