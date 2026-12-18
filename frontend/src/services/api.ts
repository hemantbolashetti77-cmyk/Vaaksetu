import axios from 'axios';

// Shared HTTP client pointing to the Express backend (/api is proxied to port 8080 in dev)
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 30000,
});

// Attach saved auth token automatically if one exists in browser storage
api.interceptors.request.use(config => {
  const token = localStorage.getItem('vaaksetu_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Helper to upload a recorded audio blob for server-side speech transcription (optional). */
export const transcribeAudio = (audioBlob: Blob) => {
  const form = new FormData();
  form.append('audio', audioBlob, 'recording.webm');
  return api.post('/asr', form, { headers: { 'Content-Type': 'multipart/form-data' } });
};

/** Helper to send a chat message to an optional server chat endpoint. */
export const sendMessage = (message: string, sessionId?: string) =>
  api.post('/chat', { message, session_id: sessionId });

/** Fetch all patient consultation records from MongoDB. */
export const getSessions = () => api.get('/sessions');
/** Fetch a single patient record by ID. */
export const getSession = (id: string) => api.get(`/sessions/${id}`);
/** Delete a patient record by ID from MongoDB. */
export const deleteSession = (id: string) => api.delete(`/sessions/${id}`);

export default api;
