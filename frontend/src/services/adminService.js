import api from './api';

export const adminService = {
  dashboard: () => api.get('/admin/dashboard').then((r) => r.data),
  listUsers: () => api.get('/admin/users').then((r) => r.data),
  createUser: (payload) => api.post('/users', payload).then((r) => r.data),
  updateUser: (id, payload) => api.put(`/admin/users/${id}`, payload).then((r) => r.data),
  approveUserRole: (id) => api.post(`/admin/users/${id}/approve`).then((r) => r.data),
  rejectUserRole: (id) => api.post(`/admin/users/${id}/reject`).then((r) => r.data),
  deleteUser: (id) => api.delete(`/admin/users/${id}`).then((r) => r.data),
};

export default adminService;
