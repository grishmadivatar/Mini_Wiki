import api from './api';

export const chatService = {
  ask: (question, conversation_id) =>
    api
      .post('/chat/ask', { question, ...(conversation_id ? { conversation_id } : {}) })
      .then((r) => r.data),
  listConversations: () => api.get('/chat/conversations').then((r) => r.data),
  getConversation: (id) => api.get(`/chat/conversations/${id}`).then((r) => r.data),
  createConversation: (title) => api.post('/chat/conversations', { title }).then((r) => r.data),
  deleteConversation: (id) => api.delete(`/chat/conversations/${id}`).then((r) => r.data),
};

export default chatService;
