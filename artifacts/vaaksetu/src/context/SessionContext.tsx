import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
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
  addSession: (session: Session) => void;
  updateSession: (id: string, patch: Partial<Session>) => void;
  deleteSession: (id: string) => void;
  clearAllSessions: () => void;
}

const SESSIONS_STORAGE_KEY = 'vaaksetu_patient_sessions_v1';

const SessionContext = createContext<SessionContextType | undefined>(undefined);

const mockSessions: Session[] = [
  {
    id: '1',
    date: '2026-11-24T10:30:00Z',
    duration: 180,
    patientName: 'Ramesh Kumar',
    patientAge: '42',
    patientGender: 'Male',
    village: 'Central Ward',
    urgency: 'low',
    language: 'en-IN',
    source: 'voice',
    adminId: 'ADM-1024',
    adminName: 'Dr. Sunita Sharma',
    transcript: 'I have been experiencing a persistent headache for the past two days, mostly on the left side of my head.',
    response: 'Based on your symptoms, this sounds like tension headaches. These are commonly caused by stress, dehydration, or poor posture.',
    symptoms: 'Headache, left-sided pain',
  },
  {
    id: '2',
    date: '2026-11-21T14:15:00Z',
    duration: 240,
    patientName: 'Kamla Devi',
    patientAge: '36',
    patientGender: 'Female',
    village: 'North Sector',
    urgency: 'moderate',
    language: 'hi-IN',
    source: 'voice',
    adminId: 'ADM-1024',
    adminName: 'Dr. Sunita Sharma',
    transcript: 'I feel a burning sensation in my chest after eating, especially spicy or fatty foods.',
    response: 'The symptoms you describe are consistent with acid reflux (GERD). Consider dietary modifications and consult your physician.',
    symptoms: 'Chest burning, after meals',
  },
  {
    id: '3',
    date: '2026-11-15T09:00:00Z',
    duration: 120,
    patientName: 'Anita Sharma',
    patientAge: '28',
    patientGender: 'Female',
    village: 'East Block',
    urgency: 'high',
    language: 'hi-IN',
    source: 'chat',
    adminId: 'ADM-1024',
    adminName: 'Dr. Sunita Sharma',
    transcript: 'My right knee has been swollen and painful for about a week.',
    response: 'Knee swelling combined with pain could indicate a sprain, bursitis, or other joint issue. Rest and elevation may help.',
    symptoms: 'Knee swelling, joint pain',
  },
];

function loadInitialSessions(): Session[] {
  try {
    const raw = localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!raw) return mockSessions;
    const parsed = JSON.parse(raw) as Session[];
    return Array.isArray(parsed) ? parsed : mockSessions;
  } catch {
    return mockSessions;
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [sessions, setSessions] = useState<Session[]>(() => loadInitialSessions());

  useEffect(() => {
    try {
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      // ignore storage quota errors
    }
  }, [sessions]);

  const addSession = useCallback((session: Session) => {
    setSessions((prev) => [session, ...prev]);
  }, []);

  const updateSession = useCallback((id: string, patch: Partial<Session>) => {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }, []);

  const deleteSession = useCallback((id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const clearAllSessions = useCallback(() => {
    setSessions([]);
  }, []);

  return (
    <SessionContext.Provider value={{ sessions, addSession, updateSession, deleteSession, clearAllSessions }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
