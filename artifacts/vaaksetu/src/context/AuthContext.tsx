import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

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

interface StoredAccount extends AdminUser {
  pin: string;
}

interface AuthContextType {
  admin: AdminUser | null;
  isAuthenticated: boolean;
  login: (identifier: string, pin: string) => { ok: boolean; error?: string };
  register: (input: {
    fullName: string;
    adminId: string;
    email: string;
    phone: string;
    department: string;
    location: string;
    preferredLanguage: string;
    pin: string;
  }) => { ok: boolean; error?: string };
  loginDemoAdmin: () => void;
  logout: () => void;
  updatePreferredLanguage: (lang: string) => void;
}

const ACTIVE_ADMIN_KEY = 'vaaksetu_active_admin_v1';
const ACCOUNTS_KEY = 'vaaksetu_admin_accounts_v1';

const defaultDemoAccount: StoredAccount = {
  id: 'admin-demo-1',
  adminId: 'ADM-1024',
  fullName: 'Dr. Sunita Sharma',
  email: 'admin@vaaksetu.health',
  phone: '9876543210',
  department: 'Primary Triage & Telehealth',
  location: 'Central Health Hub',
  preferredLanguage: 'en-IN',
  pin: '1234',
  loggedInAt: new Date().toISOString(),
};

function loadAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) {
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([defaultDemoAccount]));
      return [defaultDemoAccount];
    }
    const parsed = JSON.parse(raw) as StoredAccount[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [defaultDemoAccount];
  } catch {
    return [defaultDemoAccount];
  }
}

function loadActiveAdmin(): AdminUser | null {
  try {
    const raw = localStorage.getItem(ACTIVE_ADMIN_KEY);
    return raw ? (JSON.parse(raw) as AdminUser) : null;
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(() => loadActiveAdmin());

  useEffect(() => {
    if (admin) {
      localStorage.setItem(ACTIVE_ADMIN_KEY, JSON.stringify(admin));
    } else {
      localStorage.removeItem(ACTIVE_ADMIN_KEY);
    }
  }, [admin]);

  const login = useCallback((identifier: string, pin: string) => {
    const accounts = loadAccounts();
    const query = identifier.trim().toLowerCase();
    const match = accounts.find(
      (a) =>
        a.adminId.toLowerCase() === query ||
        a.email.toLowerCase() === query ||
        a.phone.trim() === identifier.trim(),
    );
    if (!match) {
      return { ok: false, error: 'Admin ID, Email, or Phone not found. Try Demo Login or create an account.' };
    }
    if (match.pin !== pin.trim()) {
      return { ok: false, error: 'Incorrect PIN/password. Please verify and try again.' };
    }
    const { pin: _pin, ...publicAdmin } = match;
    setAdmin({ ...publicAdmin, loggedInAt: new Date().toISOString() });
    return { ok: true };
  }, []);

  const register = useCallback(
    (input: {
      fullName: string;
      adminId: string;
      email: string;
      phone: string;
      department: string;
      location: string;
      preferredLanguage: string;
      pin: string;
    }) => {
      const accounts = loadAccounts();
      const exists = accounts.some(
        (a) =>
          a.adminId.toLowerCase() === input.adminId.trim().toLowerCase() ||
          a.email.toLowerCase() === input.email.trim().toLowerCase() ||
          a.phone.trim() === input.phone.trim(),
      );
      if (exists) {
        return { ok: false, error: 'An admin account with this ID, Email, or Phone already exists.' };
      }
      const newAccount: StoredAccount = {
        id: `admin-${Date.now()}`,
        adminId: input.adminId.trim().toUpperCase(),
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        department: input.department.trim(),
        location: input.location.trim(),
        preferredLanguage: input.preferredLanguage,
        pin: input.pin.trim(),
        loggedInAt: new Date().toISOString(),
      };
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([newAccount, ...accounts]));
      const { pin: _pin, ...publicAdmin } = newAccount;
      setAdmin(publicAdmin);
      return { ok: true };
    },
    [],
  );

  const loginDemoAdmin = useCallback(() => {
    const { pin: _pin, ...publicAdmin } = defaultDemoAccount;
    setAdmin({ ...publicAdmin, loggedInAt: new Date().toISOString() });
  }, []);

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

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
