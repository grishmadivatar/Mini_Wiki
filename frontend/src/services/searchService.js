import api from './api';

export const searchService = {
  keyword: (params = {}) => api.get('/search', { params }).then((r) => r.data),
  semantic: (query, top_k) =>
    api.post('/search/semantic', { query, ...(top_k ? { top_k } : {}) }).then((r) => r.data),
};

export default searchService;
