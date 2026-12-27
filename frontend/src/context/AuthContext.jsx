import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (!raw || !token) {
      return null;
    }
    return JSON.parse(raw);
  } catch {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    return null;
  }
}

export function getHomePathForRole(role) {
  return role === 'RECRUITER' ? '/recruiter' : '/candidate';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem('token'));

  const persistSession = useCallback((authData) => {
    const sessionUser = {
      name: authData.name,
      email: authData.email,
      role: authData.role,
    };
    localStorage.setItem('token', authData.token);
    localStorage.setItem('user', JSON.stringify(sessionUser));
    setToken(authData.token);
    setUser(sessionUser);
    return sessionUser;
  }, []);

  const login = useCallback(
    async ({ email, password }) => {
      const { data } = await api.post('/auth/login', { email, password });
      return persistSession(data);
    },
    [persistSession]
  );

  const register = useCallback(
    async ({ name, email, password, role }) => {
      const { data } = await api.post('/auth/register', { name, email, password, role });
      return persistSession(data);
    },
    [persistSession]
  );

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      login,
      register,
      logout,
    }),
    [user, token, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
