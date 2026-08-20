import api from './api';

/**
 * Booking endpoints — shapes per docs/API.md.
 *
 * The API side lands in Module 5 (BE2) and the full checkout UI in Module 8
 * (FE2). This wrapper exists now so the event page's booking button calls the
 * real endpoint rather than a stub: until Module 5 ships it returns
 * 501 NOT_IMPLEMENTED, which surfaces as a clear message instead of a
 * fake success.
 */
export const bookingService = {
  /**
   * POST /bookings — reserves seats and returns a Stripe clientSecret.
   *
   * The booking is created `pending`. Only the Stripe webhook confirms it —
   * never treat this response as a completed purchase.
   */
  async create({ eventId, quantity, couponCode }) {
    const { data } = await api.post('/bookings', { eventId, quantity, couponCode });
    return data.data;
  },

  /** GET /bookings/my */
  async listMine(params = {}) {
    const { data } = await api.get('/bookings/my', { params });
    return { bookings: data.data, meta: data.meta };
  },

  /** GET /bookings/:id — poll after payment until bookingStatus is confirmed. */
  async get(id) {
    const { data } = await api.get(`/bookings/${id}`);
    return data.data.booking ?? data.data;
  },

  /** DELETE /bookings/:id — cancels and releases the seats. */
  async cancel(id) {
    const { data } = await api.delete(`/bookings/${id}`);
    return data;
  },
};
