import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import api from '@/services/api';

/** Details of the currently signed-in clinic administrator. */
export interface AdminUser {
  id: string;
  adminId: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  location: string;
  preferredLanguage: string;
  loggedInAt: string;
}

interface AuthContextType {
  admin: AdminUser | null;
  isAuthenticated: boolean;
  login: (identifier: string, pin: string) => Promise<{ ok: boolean; error?: string }>;
  register: (input: {
    fullName: string;
    adminId: string;
    email: string;
    phone: string;
    department: string;
    location: string;
    preferredLanguage: string;
    pin: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  loginDemoAdmin: () => Promise<void>;
  logout: () => void;
  updatePreferredLanguage: (lang: string) => void;
}

// Key used to remember the signed-in admin across browser refreshes
const ACTIVE_ADMIN_KEY = 'vaaksetu_active_admin_v1';

// Offline fallback profile if the user clicks "Demo Sign-In" when the backend is offline
const demoAdminFallback: AdminUser = {
  id: 'admin-demo-1',
  adminId: 'ADM-1024',
  fullName: 'Dr. Sunita Sharma',
  email: 'admin@vaaksetu.health',
  phone: '9876543210',
  department: 'Primary Triage & Telehealth',
  location: 'Central Health Hub',
  preferredLanguage: 'en-IN',
  loggedInAt: new Date().toISOString(),
};

/** Reads the previously signed-in admin from localStorage, if available. */
function loadActiveAdmin(): AdminUser | null {
  try {
    const raw = localStorage.getItem(ACTIVE_ADMIN_KEY);
    return raw ? (JSON.parse(raw) as AdminUser) : null;
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Provides admin sign-in, registration, and logout state to the entire app. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(() => loadActiveAdmin());

  // Keep localStorage in sync whenever the logged-in admin changes
  useEffect(() => {
    if (admin) {
      localStorage.setItem(ACTIVE_ADMIN_KEY, JSON.stringify(admin));
    } else {
      localStorage.removeItem(ACTIVE_ADMIN_KEY);
    }
  }, [admin]);

  // Verify credentials against POST /api/auth/login (stored in MongoDB)
  const login = useCallback(async (identifier: string, pin: string) => {
    try {
      const res = await api.post<{ admin: AdminUser }>('/auth/login', { identifier, pin });
      setAdmin(res.data.admin);
      return { ok: true };
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Admin login failed. Please verify your credentials.';
      return { ok: false, error: message };
    }
  }, []);

  // Create a new admin in MongoDB via POST /api/auth/register
  const register = useCallback(
    async (input: {
      fullName: string;
      adminId: string;
      email: string;
      phone: string;
      department: string;
      location: string;
      preferredLanguage: string;
      pin: string;
    }) => {
      try {
        const res = await api.post<{ admin: AdminUser }>('/auth/register', input);
        setAdmin(res.data.admin);
        return { ok: true };
      } catch (err: unknown) {
        const message =
          (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          'Admin registration failed.';
        return { ok: false, error: message };
      }
    },
    [],
  );

  // One-click sign-in using the seeded default admin (ADM-1024 / PIN 1234)
  const loginDemoAdmin = useCallback(async () => {
    const res = await login('ADM-1024', '1234');
    if (!res.ok) {
      setAdmin({ ...demoAdminFallback, loggedInAt: new Date().toISOString() });
    }
  }, [login]);

  const logout = useCallback(() => {
    setAdmin(null);
  }, []);

  const updatePreferredLanguage = useCallback((lang: string) => {
    setAdmin((prev) => (prev ? { ...prev, preferredLanguage: lang } : prev));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        admin,
        isAuthenticated: Boolean(admin),
        login,
        register,
        loginDemoAdmin,
        logout,
        updatePreferredLanguage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/** Custom hook so any page/component can access the logged-in admin. */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
