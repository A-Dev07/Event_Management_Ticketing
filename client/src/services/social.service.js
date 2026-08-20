import api from './api';

/** Reviews, wishlist and notifications. */

export const reviewService = {
  async list(eventId, params = {}) {
    const { data } = await api.get(`/events/${eventId}/reviews`, { params });
    return { reviews: data.data, meta: data.meta };
  },

  async create(eventId, { rating, comment }) {
    const { data } = await api.post(`/events/${eventId}/reviews`, { rating, comment });
    return data.data.review;
  },

  async update(id, payload) {
    const { data } = await api.put(`/reviews/${id}`, payload);
    return data.data.review;
  },

  async remove(id) {
    const { data } = await api.delete(`/reviews/${id}`);
    return data;
  },

  async mine(params = {}) {
    const { data } = await api.get('/reviews/mine', { params });
    return { reviews: data.data, meta: data.meta };
  },
};

export const wishlistService = {
  async list(params = {}) {
    const { data } = await api.get('/wishlist', { params });
    return { events: data.data, meta: data.meta };
  },

  /** Toggles — returns the resulting state rather than requiring the caller to track it. */
  async toggle(eventId) {
    const { data } = await api.post(`/wishlist/${eventId}`);
    return data.data.wishlisted;
  },

  async check(eventId) {
    const { data } = await api.get(`/wishlist/check/${eventId}`);
    return data.data.wishlisted;
  },
};

export const notificationService = {
  async list(params = {}) {
    const { data } = await api.get('/notifications', { params });
    return { notifications: data.data, meta: data.meta };
  },

  async markRead(id) {
    const { data } = await api.patch(`/notifications/${id}/read`);
    return data.data.notification;
  },

  async markAllRead() {
    const { data } = await api.patch('/notifications/read-all');
    return data.data;
  },

  async remove(id) {
    const { data } = await api.delete(`/notifications/${id}`);
    return data;
  },
};
