import api from './api';

/** Profile, payments and admin user management. */
export const userService = {
  async getProfile() {
    const { data } = await api.get('/users/profile');
    return data.data.user;
  },

  /** Accepts an optional `avatar` File; sends multipart only when one is present. */
  async updateProfile({ name, phone, avatar }) {
    let payload = { name, phone };

    if (avatar instanceof File) {
      const fd = new FormData();
      if (name) fd.append('name', name);
      if (phone) fd.append('phone', phone);
      fd.append('avatar', avatar);
      payload = fd;
    }

    const { data } = await api.put('/users/profile', payload);
    return data.data.user;
  },

  async changePassword({ currentPassword, newPassword }) {
    const { data } = await api.put('/users/password', { currentPassword, newPassword });
    return data;
  },

  // ── Admin ───────────────────────────────────────────────
  async list(params = {}) {
    const { data } = await api.get('/users', { params });
    return { users: data.data, meta: data.meta };
  },

  async setStatus(id, isActive) {
    const { data } = await api.patch(`/users/${id}/status`, { isActive });
    return data.data.user;
  },

  async remove(id) {
    const { data } = await api.delete(`/users/${id}`);
    return data;
  },
};

export const paymentService = {
  async listMine(params = {}) {
    const { data } = await api.get('/payments/my', { params });
    return { payments: data.data, meta: data.meta };
  },

  async listAll(params = {}) {
    const { data } = await api.get('/payments', { params });
    return { payments: data.data, meta: data.meta };
  },

  /** Reopens payment for a booking whose first attempt failed. */
  async createIntent(bookingId) {
    const { data } = await api.post('/payments/create-intent', { bookingId });
    return data.data.clientSecret;
  },

  /**
   * Development only — drives the same fulfilment code as the webhook.
   * The server 404s this in production and whenever real Stripe keys exist.
   */
  async simulate(bookingId, outcome = 'succeeded') {
    const { data } = await api.post('/payments/simulate', { bookingId, outcome });
    return data.data;
  },
};

export const ticketService = {
  /** QR data URL for on-screen display. */
  async getQr(bookingId) {
    const { data } = await api.get(`/bookings/${bookingId}/qr`);
    return data.data;
  },

  /**
   * Downloads the PDF.
   *
   * Must be fetched as a blob — the endpoint returns PDF bytes, and the
   * default JSON handling would corrupt them.
   */
  async downloadPdf(bookingId, ticketId) {
    const res = await api.get(`/bookings/${bookingId}/ticket.pdf`, { responseType: 'blob' });

    const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `eventhub-${ticketId}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Released on the next tick; revoking immediately can cancel the download.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  async resend(bookingId) {
    const { data } = await api.post(`/bookings/${bookingId}/resend`);
    return data;
  },

  /** Organizer scan endpoint. */
  async verify(token) {
    const { data } = await api.post('/bookings/verify', { token });
    return data.data;
  },
};
