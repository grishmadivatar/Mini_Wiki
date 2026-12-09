import api from './api';

export const articleService = {
  list: (params = {}) => api.get('/articles', { params }).then((r) => r.data),
  search: (params = {}) => api.get('/articles/search', { params }).then((r) => r.data),
  get: (id, params = {}) => api.get(`/articles/${id}`, { params }).then((r) => r.data),
  create: (payload) => api.post('/articles', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/articles/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/articles/${id}`).then((r) => r.data),
  restore: (id) => api.post(`/articles/${id}/restore`).then((r) => r.data),
  listVersions: (id) => api.get(`/articles/${id}/versions`).then((r) => r.data),
  getVersion: (id, versionId) => api.get(`/articles/${id}/versions/${versionId}`).then((r) => r.data),
  compareVersions: (id, fromVersion, toVersion) =>
    api
      .get(`/articles/${id}/versions/compare`, { params: { from: fromVersion, to: toVersion } })
      .then((r) => r.data),
};

export default articleService;
