import { useState, useCallback, useEffect } from 'react';
import api from '@/services/api';
import { analyzeSymptoms, type UrgencyLevel } from '@/utils/symptomAnalyzer';

/** One chat message shown in the Chat page. */
export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  urgency?: UrgencyLevel;
}

/** A full conversation thread saved in MongoDB (/api/chats) and localStorage. */
export interface ChatThread {
  id: string;
  title: string;
  updatedAt: string;
  language: string;
  messages: Array<Omit<Message, 'timestamp'> & { timestamp: string }>;
}

const CHAT_THREADS_KEY = 'vaaksetu_chat_threads_v1';

/** Reads cached chat threads from localStorage before the server responds. */
function loadThreads(): ChatThread[] {
  try {
    const raw = localStorage.getItem(CHAT_THREADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatThread[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Manages the active chat conversation, analyzes user messages for symptoms,
 * and saves every thread to MongoDB via /api/chats.
 */
export function useChat(language = 'en-IN') {
  const [threads, setThreads] = useState<ChatThread[]>(() => loadThreads());
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .get<{ threads: ChatThread[] }>('/chats')
      .then((res) => {
        if (active && Array.isArray(res.data?.threads)) {
          setThreads(res.data.threads);
        }
      })
      .catch(() => {
        // Keep local cache if backend is temporarily unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_THREADS_KEY, JSON.stringify(threads));
    } catch {
      // ignore storage quota errors
    }
  }, [threads]);

  const syncThread = useCallback((threadId: string, nextMessages: Message[], lang: string) => {
    const firstUser = nextMessages.find((m) => m.role === 'user');
    const title = firstUser ? firstUser.content.slice(0, 42) : 'New Consultation';
    const serialized = nextMessages.map((m) => ({
      ...m,
      timestamp: m.timestamp.toISOString(),
    }));
    const updated: ChatThread = {
      id: threadId,
      title,
      updatedAt: new Date().toISOString(),
      language: lang,
      messages: serialized,
    };

    setThreads((prev) => [updated, ...prev.filter((t) => t.id !== threadId)]);
    void api.put(`/chats/${threadId}`, updated).catch(() => undefined);
  }, []);

  const sendMessage = useCallback(
    async (content: string, overrideLanguage?: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;

      const activeLang = overrideLanguage || language;
      const threadId = activeThreadId ?? `chat-${Date.now()}`;
      if (!activeThreadId) setActiveThreadId(threadId);

      const userMsg: Message = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        content: trimmed,
        timestamp: new Date(),
      };

      const withUser = [...messages, userMsg];
      setMessages(withUser);
      setIsLoading(true);
      setError(null);

      try {
        await new Promise((res) => setTimeout(res, 650));
        const triage = analyzeSymptoms(trimmed, activeLang);
        const aiMsg: Message = {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          content: triage.response,
          timestamp: new Date(),
          urgency: triage.urgency,
        };
        const withAi = [...withUser, aiMsg];
        setMessages(withAi);
        syncThread(threadId, withAi, activeLang);
        return { userMsg, aiMsg, triage };
      } catch {
        setError('Failed to analyse symptoms. Please try again.');
        return undefined;
      } finally {
        setIsLoading(false);
      }
    },
    [activeThreadId, language, messages, syncThread],
  );

  const selectThread = useCallback(
    (threadId: string) => {
      const found = threads.find((t) => t.id === threadId);
      if (!found) return;
      setActiveThreadId(found.id);
      setMessages(
        found.messages.map((m) => ({
          ...m,
          timestamp: new Date(m.timestamp),
        })),
      );
      setError(null);
    },
    [threads],
  );

  const deleteThread = useCallback(
    (threadId: string) => {
      setThreads((prev) => prev.filter((t) => t.id !== threadId));
      void api.delete(`/chats/${threadId}`).catch(() => undefined);
      if (activeThreadId === threadId) {
        setActiveThreadId(null);
        setMessages([]);
      }
    },
    [activeThreadId],
  );

  const clearMessages = useCallback(() => {
    setActiveThreadId(null);
    setMessages([]);
    setError(null);
  }, []);

  return {
    threads,
    activeThreadId,
    messages,
    isLoading,
    error,
    sendMessage,
    selectThread,
    deleteThread,
    clearMessages,
  };
}
