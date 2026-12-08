import api from './api';

export const authService = {
  login: (email, password) => api.post('/auth/login', { email, password }).then((r) => r.data),
  register: (email, full_name, password) =>
    api.post('/auth/register', { email, full_name, password }).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  updateProfile: (full_name) => api.put('/users/me', { full_name }).then((r) => r.data),
};

export default authService;
