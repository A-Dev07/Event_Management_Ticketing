import api from './api';

/**
 * Event and category endpoints.
 *
 * Components never call axios directly — every request goes through a named
 * function here, so a change to the API surface is a one-file edit and the
 * query-parameter names stay in sync with docs/API.md.
 */

/** Drops empty values so the URL doesn't fill with `&category=&location=`. */
function clean(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, v]) => v !== undefined && v !== null && v !== '' && v !== false,
    ),
  );
}

export const eventService = {
  /** GET /events — public listing with filters. Returns { data, meta }. */
  async list(params = {}) {
    const { data } = await api.get('/events', { params: clean(params) });
    return { events: data.data, meta: data.meta };
  },

  /** GET /events/:idOrSlug */
  async get(idOrSlug) {
    const { data } = await api.get(`/events/${idOrSlug}`);
    return data.data.event;
  },

  /** GET /events/organizer/mine */
  async listMine(params = {}) {
    const { data } = await api.get('/events/organizer/mine', { params: clean(params) });
    return { events: data.data, meta: data.meta };
  },

  /** GET /events/admin/all */
  async listAll(params = {}) {
    const { data } = await api.get('/events/admin/all', { params: clean(params) });
    return { events: data.data, meta: data.meta };
  },

  /**
   * POST /events — multipart, because it carries the banner image.
   * @param {object} payload plain fields plus an optional `image` File
   */
  async create(payload) {
    const { data } = await api.post('/events', toFormData(payload));
    return data.data.event;
  },

  async update(id, payload) {
    const { data } = await api.put(`/events/${id}`, toFormData(payload));
    return data.data.event;
  },

  async remove(id) {
    const { data } = await api.delete(`/events/${id}`);
    return data;
  },

  /** PATCH /events/:id/status — admin approve/reject. */
  async setStatus(id, status, rejectionReason) {
    const { data } = await api.patch(`/events/${id}/status`, { status, rejectionReason });
    return data.data.event;
  },
};

export const categoryService = {
  /** GET /categories — `withCounts` adds eventCount for the home page. */
  async list({ withCounts = false } = {}) {
    const { data } = await api.get('/categories', {
      params: withCounts ? { withCounts: true } : {},
    });
    return data.data.categories;
  },
};

/**
 * Builds FormData, skipping empty values.
 *
 * Sending `""` for an omitted optional field would fail server-side
 * validation, since every multipart value arrives as a string.
 */
function toFormData(payload) {
  const fd = new FormData();

  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined || value === null || value === '') continue;
    fd.append(key, value instanceof File ? value : String(value));
  }

  return fd;
}
