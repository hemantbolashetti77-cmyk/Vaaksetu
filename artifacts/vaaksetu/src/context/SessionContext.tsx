import React, { createContext, useContext, useState, useCallback } from 'react';

export interface Session {
  id: string;
  date: string;
  duration: number;
  transcript: string;
  response: string;
  symptoms: string;
}

interface SessionContextType {
  sessions: Session[];
  addSession: (session: Session) => void;
  deleteSession: (id: string) => void;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

const mockSessions: Session[] = [
  {
    id: '1',
    date: '2026-04-08T10:30:00Z',
    duration: 180,
    transcript: 'I have been experiencing a persistent headache for the past two days, mostly on the left side of my head.',
    response: 'Based on your symptoms, this sounds like tension headaches. These are commonly caused by stress, dehydration, or poor posture.',
    symptoms: 'Headache, left-sided pain',
  },
  {
    id: '2',
    date: '2026-04-05T14:15:00Z',
    duration: 240,
    transcript: 'I feel a burning sensation in my chest after eating, especially spicy or fatty foods.',
    response: 'The symptoms you describe are consistent with acid reflux (GERD). Consider dietary modifications and consult your physician.',
    symptoms: 'Chest burning, after meals',
  },
  {
    id: '3',
    date: '2026-04-01T09:00:00Z',
    duration: 120,
    transcript: 'My right knee has been swollen and painful for about a week.',
    response: 'Knee swelling combined with pain could indicate a sprain, bursitis, or other joint issue. Rest and elevation may help.',
    symptoms: 'Knee swelling, joint pain',
  },
];

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [sessions, setSessions] = useState<Session[]>(mockSessions);

  const addSession = useCallback((session: Session) => {
    setSessions(prev => [session, ...prev]);
  }, []);

  const deleteSession = useCallback((id: string) => {
    setSessions(prev => prev.filter(s => s.id !== id));
  }, []);

  return (
    <SessionContext.Provider value={{ sessions, addSession, deleteSession }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
