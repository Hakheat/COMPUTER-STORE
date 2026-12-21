import React, { createContext, useContext, useState } from 'react';
import { apiClient } from '../services/api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('ep_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('ep_token') || null);

  async function login(email, password) {
    const { data } = await apiClient.post('/auth/login', { email, password });
    localStorage.setItem('ep_token', data.data.token);
    localStorage.setItem('ep_user', JSON.stringify(data.data.user));
    setToken(data.data.token);
    setUser(data.data.user);
    return data.data.user;
  }

  async function logout() {
    try {
      if (token) await apiClient.post('/auth/logout');
    } catch {
      // ignore network errors on logout
    }
    localStorage.removeItem('ep_token');
    localStorage.removeItem('ep_user');
    setToken(null);
    setUser(null);
  }

  function hasPermission(perm) {
    return Boolean(user?.permissions?.includes(perm));
  }

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated: Boolean(token && user), login, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
