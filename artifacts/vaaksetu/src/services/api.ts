import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 30000,
});

api.interceptors.request.use(config => {
  const token = localStorage.getItem('vaaksetu_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const transcribeAudio = (audioBlob: Blob) => {
  const form = new FormData();
  form.append('audio', audioBlob, 'recording.webm');
  return api.post('/asr', form, { headers: { 'Content-Type': 'multipart/form-data' } });
};

export const sendMessage = (message: string, sessionId?: string) =>
  api.post('/chat', { message, session_id: sessionId });

export const getSessions = () => api.get('/sessions');
export const getSession = (id: string) => api.get(`/sessions/${id}`);
export const deleteSession = (id: string) => api.delete(`/sessions/${id}`);

export default api;
