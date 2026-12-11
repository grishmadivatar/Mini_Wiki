import api from './api';

export const searchService = {
  keyword: (params = {}) => api.get('/search', { params }).then((r) => r.data),
  semantic: (query, top_k, category) =>
    api
      .post('/search/semantic', {
        query,
        ...(top_k ? { top_k } : {}),
        ...(category ? { category } : {}),
      })
      .then((r) => r.data),
  refreshIndex: () => api.post('/search/refresh').then((r) => r.data),
};

export default searchService;
