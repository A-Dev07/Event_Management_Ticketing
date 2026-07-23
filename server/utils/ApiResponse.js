/**
 * Response helpers enforcing the single envelope defined in docs/API.md:
 *
 *   { success, data, message, meta? }
 *
 * Controllers should always go through these rather than calling res.json
 * directly, so the frontend can rely on one shape everywhere.
 */

/**
 * @param {import('express').Response} res
 * @param {*} data
 * @param {string} [message]
 * @param {number} [statusCode=200]
 */
export function ok(res, data, message = '', statusCode = 200) {
  return res.status(statusCode).json({ success: true, data, message });
}

export function created(res, data, message = 'Created successfully') {
  return ok(res, data, message, 201);
}

/**
 * Paginated list response.
 *
 * @param {import('express').Response} res
 * @param {Array} items
 * @param {{page:number, limit:number, total:number}} pagination
 */
export function paginated(res, items, { page, limit, total }, message = '') {
  return res.status(200).json({
    success: true,
    data: items,
    message,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}

/**
 * Normalises `?page=&limit=` into safe integers.
 *
 * The limit is capped — without a ceiling, `?limit=100000` lets any visitor
 * pull the entire collection in one request.
 */
export function parsePagination(query, { defaultLimit = 12, maxLimit = 100 } = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}
