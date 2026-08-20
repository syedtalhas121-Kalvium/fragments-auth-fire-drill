import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { jwtDecode } from 'jwt-decode';
import api from '../api/client';

const AuthContext = createContext();

const decodeSession = (sessionToken) => {
  if (!sessionToken) return null;

  try {
    const payload = jwtDecode(sessionToken);
    if (payload.exp && payload.exp * 1000 <= Date.now()) return null;
    return {
      id: payload.userId,
      email: payload.email,
      role: payload.role,
    };
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(() => decodeSession(localStorage.getItem('token')));

  useEffect(() => {
    const sessionUser = decodeSession(token);
    if (!sessionUser) {
      localStorage.removeItem('token');
      localStorage.removeItem('csrfToken');
      setToken(null);
      setUser(null);
      return;
    }
    setUser(sessionUser);
  }, [token]);

  const login = (data) => {
    const sessionUser = decodeSession(data.token);
    if (!sessionUser?.role || !data.csrfToken) {
      throw new Error('Server returned an invalid session');
    }
    localStorage.setItem('token', data.token);
    localStorage.setItem('csrfToken', data.csrfToken);
    setToken(data.token);
    setUser(sessionUser);
  };

  const logout = async () => {
    try {
      if (token) await api.post('/auth/logout');
    } catch {
      // Local cleanup still runs when the server has already expired the session.
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('csrfToken');
      setToken(null);
      setUser(null);
    }
  };

  const role = user?.role || null;
  const value = useMemo(() => ({ user, token, role, login, logout }), [user, token, role]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
