import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import api from '@/services/api';

export type UserRole = 'admin' | 'asha' | 'supervisor' | 'patient';

export interface AuthUser {
  id: string;
  userCode: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  assignedVillages: string[];
  assignedSupervisorId?: string;
  linkedMemberId?: string;
  preferredLanguage?: 'en' | 'kn';
  isActive: boolean;
  lastLoginAt?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (identifier: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithPhone: (phone: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const TOKEN_KEY = 'asha_ht_token';
const USER_KEY = 'asha_ht_user';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Remove any legacy persisted localStorage session so closing the browser always requires fresh sign-in
  const [token, setToken] = useState<string | null>(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    return sessionStorage.getItem(TOKEN_KEY);
  });
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = sessionStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(Boolean(sessionStorage.getItem(TOKEN_KEY)));

  const refreshProfile = useCallback(async () => {
    const activeToken = sessionStorage.getItem(TOKEN_KEY);
    if (!activeToken) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get<{ user: AuthUser }>('/auth/me');
      setUser(res.data.user);
      sessionStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
    } catch {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const login = useCallback(async (identifier: string, password: string) => {
    try {
      const res = await api.post<{ token: string; user: AuthUser }>('/auth/login', { identifier, password });
      sessionStorage.setItem(TOKEN_KEY, res.data.token);
      sessionStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
      setToken(res.data.token);
      setUser(res.data.user);
      return { ok: true };
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Sign in failed. Please check your User Code / Email and password.';
      return { ok: false, error: message };
    }
  }, []);

  const loginWithPhone = useCallback(async (phone: string) => {
    try {
      const res = await api.post<{ token: string; user: AuthUser }>('/auth/patient-phone', { phone });
      sessionStorage.setItem(TOKEN_KEY, res.data.token);
      sessionStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
      setToken(res.data.token);
      setUser(res.data.user);
      return { ok: true };
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not find a patient or family record with this phone number.';
      return { ok: false, error: message };
    }
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        loginWithPhone,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
