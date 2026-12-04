import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import api from '@/services/api';
import type { UrgencyLevel } from '@/utils/symptomAnalyzer';

export interface Session {
  id: string;
  date: string;
  duration: number;
  transcript: string;
  response: string;
  symptoms: string;
  patientName?: string;
  patientAge?: string;
  patientGender?: 'Female' | 'Male' | 'Other';
  village?: string;
  urgency?: UrgencyLevel;
  language?: string;
  source?: 'voice' | 'chat' | 'manual';
  adminId?: string;
  adminName?: string;
}

interface SessionContextType {
  sessions: Session[];
  loading: boolean;
  addSession: (session: Session) => void;
  updateSession: (id: string, patch: Partial<Session>) => void;
  deleteSession: (id: string) => void;
  clearAllSessions: () => void;
}

const SESSIONS_STORAGE_KEY = 'vaaksetu_patient_sessions_v1';

const SessionContext = createContext<SessionContextType | undefined>(undefined);

function loadCachedSessions(): Session[] {
  try {
    const raw = localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Session[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [sessions, setSessions] = useState<Session[]>(() => loadCachedSessions());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get<{ sessions: Session[] }>('/sessions')
      .then((res) => {
        if (active && Array.isArray(res.data?.sessions)) {
          setSessions(res.data.sessions);
        }
      })
      .catch(() => {
        // Keep cached sessions if backend is temporarily unreachable
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      // ignore storage quota errors
    }
  }, [sessions]);

  const addSession = useCallback((session: Session) => {
    setSessions((prev) => [session, ...prev]);
    void api.post('/sessions', session).catch(() => undefined);
  }, []);

  const updateSession = useCallback((id: string, patch: Partial<Session>) => {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    void api.patch(`/sessions/${id}`, patch).catch(() => undefined);
  }, []);

  const deleteSession = useCallback((id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    void api.delete(`/sessions/${id}`).catch(() => undefined);
  }, []);

  const clearAllSessions = useCallback(() => {
    setSessions([]);
    void api.delete('/sessions').catch(() => undefined);
  }, []);

  return (
    <SessionContext.Provider value={{ sessions, loading, addSession, updateSession, deleteSession, clearAllSessions }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
