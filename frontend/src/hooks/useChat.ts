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

  // Save the updated list of chat threads into browser localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CHAT_THREADS_KEY, JSON.stringify(threads));
    } catch {
      // Ignore browser storage quota errors
    }
  }, [threads]);

  // Updates the sidebar thread list AND sends the thread to MongoDB via PUT /api/chats/:id
  const syncThread = useCallback((threadId: string, nextMessages: Message[], lang: string) => {
    // Use the first user message (up to 42 chars) as the sidebar title
    const firstUser = nextMessages.find((m) => m.role === 'user');
    const title = firstUser ? firstUser.content.slice(0, 42) : 'New Consultation';
    // Convert Date objects into ISO strings so they can be sent as JSON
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

    // Move this updated thread to the top of the sidebar list
    setThreads((prev) => [updated, ...prev.filter((t) => t.id !== threadId)]);
    // Save to MongoDB in the background
    void api.put(`/chats/${threadId}`, updated).catch(() => undefined);
  }, []);

  // Sends a user message, analyzes its symptoms, appends the AI reply, and saves to MongoDB
  const sendMessage = useCallback(
    async (content: string, overrideLanguage?: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;

      const activeLang = overrideLanguage || language;
      // Reuse the current chat thread ID, or create a new one for a fresh chat
      const threadId = activeThreadId ?? `chat-${Date.now()}`;
      if (!activeThreadId) setActiveThreadId(threadId);

      // Build the user message bubble
      const userMsg: Message = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        content: trimmed,
        timestamp: new Date(),
      };

      // Show the user's message immediately and turn on the typing dots
      const withUser = [...messages, userMsg];
      setMessages(withUser);
      setIsLoading(true);
      setError(null);

      try {
        // Short pause for natural typing feel, then run our symptom triage analyzer
        await new Promise((res) => setTimeout(res, 650));
        const triage = analyzeSymptoms(trimmed, activeLang);
        // Build the AI guidance message bubble
        const aiMsg: Message = {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          content: triage.response,
          timestamp: new Date(),
          urgency: triage.urgency,
        };
        const withAi = [...withUser, aiMsg];
        setMessages(withAi);
        // Save the updated conversation to MongoDB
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

  // Switches to an older saved conversation when clicked in the sidebar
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

  // Deletes a chat thread locally and in MongoDB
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

  // Clears the active chat screen to start a brand-new conversation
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
