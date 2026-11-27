async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getPortfolio: (noCount = false) =>
    request(`/api/portfolio${noCount ? '?noCount=1' : ''}`),

  getFeeds: ({ source = 'all', refresh = false } = {}) =>
    request(`/api/feeds?source=${encodeURIComponent(source)}${refresh ? '&refresh=1' : ''}`),

  clapProject: (id) =>
    request(`/api/projects/${id}/clap`, { method: 'POST', body: '{}' }),

  postGuestbook: (payload) =>
    request('/api/guestbook', { method: 'POST', body: JSON.stringify(payload) }),

  postInquiry: (payload) =>
    request('/api/inquiries', { method: 'POST', body: JSON.stringify(payload) }),

  authStatus: () => request('/api/auth/status'),

  login: (password) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify({ password }) }),

  logout: () => request('/api/auth/logout', { method: 'POST', body: '{}' }),

  updateProfile: (payload) =>
    request('/api/admin/profile', { method: 'PUT', body: JSON.stringify(payload) }),

  createProject: (payload) =>
    request('/api/admin/projects', { method: 'POST', body: JSON.stringify(payload) }),

  updateProject: (id, payload) =>
    request(`/api/admin/projects/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  deleteProject: (id) =>
    request(`/api/admin/projects/${id}`, { method: 'DELETE' }),

  listInquiries: () => request('/api/admin/inquiries'),

  markInquiry: (id, isRead) =>
    request(`/api/admin/inquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_read: isRead })
    }),

  deleteInquiry: (id) =>
    request(`/api/admin/inquiries/${id}`, { method: 'DELETE' }),

  deleteGuestbook: (id) =>
    request(`/api/admin/guestbook/${id}`, { method: 'DELETE' }),

  createExperience: (payload) =>
    request('/api/admin/experience', { method: 'POST', body: JSON.stringify(payload) }),

  updateExperience: (id, payload) =>
    request(`/api/admin/experience/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  deleteExperience: (id) =>
    request(`/api/admin/experience/${id}`, { method: 'DELETE' })
};
