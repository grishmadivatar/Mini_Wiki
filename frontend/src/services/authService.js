import api from './api';

export const authService = {
  login: (email, password, role) =>
    api.post('/auth/login', { email, password, ...(role ? { role } : {}) }).then((r) => r.data),
  register: (email, full_name, password, role) =>
    api.post('/auth/register', { email, full_name, password, ...(role ? { role } : {}) }).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  updateProfile: (full_name) => api.put('/users/me', { full_name }).then((r) => r.data),
};

export default authService;
