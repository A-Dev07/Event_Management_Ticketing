import api from './api';

export const reportService = {
  async organizer(params = {}) {
    const { data } = await api.get('/reports/organizer', { params });
    return data.data;
  },

  async admin(params = {}) {
    const { data } = await api.get('/reports/admin', { params });
    return data.data;
  },

  /** Downloads a CSV. Fetched as a blob — the response isn't JSON. */
  async exportCsv(type = 'bookings') {
    const res = await api.get('/reports/export', {
      params: { type },
      responseType: 'blob',
    });

    const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `eventhub-${type}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
