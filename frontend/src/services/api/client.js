import axios from 'axios';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('ep_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const activeBranchId = localStorage.getItem('ep_active_branch');
  if (activeBranchId) {
    config.headers['X-Branch-Id'] = activeBranchId;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      localStorage.removeItem('ep_token');
      localStorage.removeItem('ep_user');
      localStorage.removeItem('ep_active_branch');
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err) {
  return (
    err?.response?.data?.error?.message ||
    err?.message ||
    'An unexpected error occurred'
  );
}
