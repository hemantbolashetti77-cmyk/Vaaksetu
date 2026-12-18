import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import api from '@/services/api';
import type { UrgencyLevel } from '@/utils/symptomAnalyzer';

/** Represents one saved patient consultation (from Voice, Chat, or Manual entry). */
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

// Local browser backup key so records remain visible even if offline temporarily
const SESSIONS_STORAGE_KEY = 'vaaksetu_patient_sessions_v1';

const SessionContext = createContext<SessionContextType | undefined>(undefined);

/** Loads cached patient sessions from browser localStorage on startup. */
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

/**
 * Manages all patient consultation records in React state,
 * keeping them synced with both MongoDB (/api/sessions) and localStorage.
 */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [sessions, setSessions] = useState<Session[]>(() => loadCachedSessions());
  const [loading, setLoading] = useState(true);

  // On initial load, fetch the authoritative list of patient records from MongoDB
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

  // Mirror any local session changes back into localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      // ignore storage quota errors
    }
  }, [sessions]);

  // Add a new patient record immediately in UI and save it to MongoDB via POST /api/sessions
  const addSession = useCallback((session: Session) => {
    setSessions((prev) => [session, ...prev]);
    void api.post('/sessions', session).catch((err) => {
      console.warn('Could not save patient record to MongoDB:', err);
    });
  }, []);

  // Update a patient record in UI and persist changes to MongoDB via PATCH /api/sessions/:id
  const updateSession = useCallback((id: string, patch: Partial<Session>) => {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    void api.patch(`/sessions/${id}`, patch).catch((err) => {
      console.warn('Could not update patient record in MongoDB:', err);
    });
  }, []);

  // Delete a patient record in UI and remove it from MongoDB via DELETE /api/sessions/:id
  const deleteSession = useCallback((id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    void api.delete(`/sessions/${id}`).catch((err) => {
      console.warn('Could not delete patient record from MongoDB:', err);
    });
  }, []);

  // Remove all patient records from UI and MongoDB
  const clearAllSessions = useCallback(() => {
    setSessions([]);
    void api.delete('/sessions').catch((err) => {
      console.warn('Could not clear patient records in MongoDB:', err);
    });
  }, []);

  return (
    <SessionContext.Provider value={{ sessions, loading, addSession, updateSession, deleteSession, clearAllSessions }}>
      {children}
    </SessionContext.Provider>
  );
}

/** Custom hook so pages can read and modify patient consultation records. */
export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
