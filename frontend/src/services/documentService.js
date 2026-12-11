import api from './api';

export const documentService = {
  list: (params = {}) => api.get('/documents', { params }).then((r) => r.data),
  get: (id) => api.get(`/documents/${id}`, { _skipAuthRedirect: true }).then((r) => r.data),
  getFileBlob: (id, download = false) =>
    api
      .get(`/documents/${id}/file`, {
        params: download ? { download: true } : undefined,
        responseType: 'blob',
        _skipAuthRedirect: true,
      })
      .then((r) => r.data),
  upload: (formData, onUploadProgress) =>
    api
      .post('/documents/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress,
      })
      .then((r) => r.data),
  update: (id, payload) => api.put(`/documents/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/documents/${id}`).then((r) => r.data),
  summarize: (id) => api.post(`/documents/${id}/summarize`).then((r) => r.data),
  recommendations: (id) => api.get(`/documents/${id}/recommendations`).then((r) => r.data),
};

export default documentService;
