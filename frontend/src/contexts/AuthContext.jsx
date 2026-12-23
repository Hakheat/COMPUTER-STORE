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
  const [activeBranchId, setActiveBranchIdState] = useState(() => localStorage.getItem('ep_active_branch') || '');

  function setActiveBranchId(branchId) {
    const val = branchId || '';
    setActiveBranchIdState(val);
    if (val) localStorage.setItem('ep_active_branch', val);
    else localStorage.removeItem('ep_active_branch');
  }

  async function login(email, password) {
    const { data } = await apiClient.post('/auth/login', { email, password });
    const loggedUser = data.data.user;
    localStorage.setItem('ep_token', data.data.token);
    localStorage.setItem('ep_user', JSON.stringify(loggedUser));
    setToken(data.data.token);
    setUser(loggedUser);

    // Auto-select single branch for non-Super-Admin users; default to All Branches for Super Admin
    if (loggedUser.roleCode === 'SUPER_ADMIN') {
      setActiveBranchId('');
    } else if (Array.isArray(loggedUser.branchIds) && loggedUser.branchIds.length === 1) {
      setActiveBranchId(loggedUser.branchIds[0]);
    } else {
      setActiveBranchId('');
    }

    return loggedUser;
  }

  async function logout() {
    try {
      if (token) await apiClient.post('/auth/logout');
    } catch {
      // ignore network errors on logout
    }
    localStorage.removeItem('ep_token');
    localStorage.removeItem('ep_user');
    localStorage.removeItem('ep_active_branch');
    setToken(null);
    setUser(null);
    setActiveBranchIdState('');
  }

  function hasPermission(perm) {
    return Boolean(user?.permissions?.includes(perm));
  }

  const isSuperAdmin = user?.roleCode === 'SUPER_ADMIN';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isSuperAdmin,
        activeBranchId,
        setActiveBranchId,
        login,
        logout,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
