import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '@/services/api';

export interface OfflineQueueItem {
  id: string;
  endpoint: string;
  method: 'POST' | 'PATCH';
  payload: Record<string, unknown>;
  label: string;
  createdAt: string;
}

const QUEUE_KEY = 'vaaksetu_offline_queue';

function readQueue(): OfflineQueueItem[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as OfflineQueueItem[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(items: OfflineQueueItem[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

export function saveOfflineCache(key: string, data: unknown) {
  try {
    localStorage.setItem(`vaaksetu_cache_${key}`, JSON.stringify({ data, savedAt: new Date().toISOString() }));
  } catch {
    // Ignore storage quota errors
  }
}

export function readOfflineCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(`vaaksetu_cache_${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: T };
    return parsed.data;
  } catch {
    return null;
  }
}

interface OfflineContextType {
  isOnline: boolean;
  queue: OfflineQueueItem[];
  syncing: boolean;
  lastSyncMessage: string | null;
  enqueueRequest: (item: Omit<OfflineQueueItem, 'id' | 'createdAt'>) => void;
  submitOrQueue: (
    endpoint: string,
    payload: Record<string, unknown>,
    label: string,
    method?: 'POST' | 'PATCH',
  ) => Promise<{ synced: boolean; queued: boolean; data?: unknown; error?: string }>;
  syncNow: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextType | undefined>(undefined);

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState<boolean>(() => navigator.onLine);
  const [queue, setQueue] = useState<OfflineQueueItem[]>(() => readQueue());
  const [syncing, setSyncing] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);

  const enqueueRequest = useCallback((item: Omit<OfflineQueueItem, 'id' | 'createdAt'>) => {
    const next: OfflineQueueItem = {
      ...item,
      id: `q-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString(),
    };
    setQueue((prev) => {
      const updated = [...prev, next];
      writeQueue(updated);
      return updated;
    });
  }, []);

  const syncNow = useCallback(async () => {
    const current = readQueue();
    if (current.length === 0 || !navigator.onLine) return;
    setSyncing(true);
    setLastSyncMessage(null);
    const remaining: OfflineQueueItem[] = [];
    let syncedCount = 0;

    for (const item of current) {
      try {
        if (item.method === 'PATCH') {
          await api.patch(item.endpoint, item.payload);
        } else {
          await api.post(item.endpoint, item.payload);
        }
        syncedCount++;
      } catch (err: unknown) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        // Keep in queue only on network error or 5xx
        if (!status || status >= 500) {
          remaining.push(item);
        }
      }
    }

    writeQueue(remaining);
    setQueue(remaining);
    setSyncing(false);
    if (syncedCount > 0) {
      setLastSyncMessage(`Synced ${syncedCount} offline record${syncedCount === 1 ? '' : 's'}.`);
    }
  }, []);

  const submitOrQueue = useCallback(
    async (
      endpoint: string,
      payload: Record<string, unknown>,
      label: string,
      method: 'POST' | 'PATCH' = 'POST',
    ) => {
      if (!navigator.onLine) {
        enqueueRequest({ endpoint, method, payload, label });
        return { synced: false, queued: true };
      }
      try {
        const res = method === 'PATCH'
          ? await api.patch(endpoint, payload)
          : await api.post(endpoint, payload);
        return { synced: true, queued: false, data: res.data };
      } catch (err: unknown) {
        const response = (err as { response?: { data?: { error?: string } } })?.response;
        if (!response) {
          // Network unreachable — save offline
          enqueueRequest({ endpoint, method, payload, label });
          return { synced: false, queued: true };
        }
        return { synced: false, queued: false, error: response.data?.error || 'Request failed.' };
      }
    },
    [enqueueRequest],
  );

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      void syncNow();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [syncNow]);

  return (
    <OfflineContext.Provider value={{ isOnline, queue, syncing, lastSyncMessage, enqueueRequest, submitOrQueue, syncNow }}>
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline() {
  const ctx = useContext(OfflineContext);
  if (!ctx) throw new Error('useOffline must be used within OfflineProvider');
  return ctx;
}
