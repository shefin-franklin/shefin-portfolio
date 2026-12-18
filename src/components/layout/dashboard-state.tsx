'use client';
import { apiClient } from '@/lib/api-client';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import type { StoreApi } from 'zustand';
import { useTaskStore } from '@/features/kanban/utils/store';
import { useChatStore } from '@/features/chat/utils/store';
import { useNotificationStore } from '@/features/notifications/utils/store';
import { saveSettings } from '@/features/settings/utils/settings-data';

function connect<T extends object, K extends keyof T>(
  store: StoreApi<T>,
  key: string,
  fields: K[],
  saved: Partial<T> | null
) {
  const initial = store.getInitialState();
  const patch = { ...initial };
  for (const field of fields) if (saved?.[field] !== undefined) patch[field] = saved[field];
  store.setState(patch);
  let queue = Promise.resolve();
  let applying = false;
  let failed = false;
  let latest: AbortController | undefined;
  const unsubscribe = store.subscribe((next, prev) => {
    if (applying || fields.every((k) => next[k] === prev[k])) return;
    latest?.abort();
    const values = Object.fromEntries(fields.map((k) => [k, next[k]]));
    queue = queue
      .then(async () => {
        await saveSettings(key, values);
        failed = false;
      })
      .catch(() => {
        failed = true;
        toast.error('Unable to save ' + key + '. Check your connection.');
      });
  });
  async function sync() {
    latest?.abort();
    const request = new AbortController();
    latest = request;
    // Do not race a pending save or discard changes after a failed write.
    await queue;
    if (request.signal.aborted || failed) return;
    try {
      const remote = await apiClient<Partial<T> | null>('/state/' + key, {
        signal: request.signal
      });
      if (request.signal.aborted || !remote) return;
      const changes: Partial<T> = {};
      for (const field of fields)
        if (
          remote[field] !== undefined &&
          JSON.stringify(remote[field]) !== JSON.stringify(store.getState()[field])
        )
          changes[field] = remote[field];
      if (!Object.keys(changes).length) return;
      applying = true;
      store.setState(changes);
    } catch {
      if (!request.signal.aborted) toast.error('Could not sync ' + key + '.');
    } finally {
      applying = false;
    }
  }
  const event = 'dashboard:sync:' + key;
  window.addEventListener(event, sync);
  return () => {
    unsubscribe();
    latest?.abort();
    window.removeEventListener(event, sync);
  };
}
type Saved<T extends { getState: () => object }> = Partial<ReturnType<T['getState']>> | null;
export function DashboardState({
  board,
  chat,
  notifications
}: {
  board: Saved<typeof useTaskStore>;
  chat: Saved<typeof useChatStore>;
  notifications: Saved<typeof useNotificationStore>;
}) {
  // The layout is keyed by application. Subsequent server refreshes must not
  // reinitialize the stores while a local write is in flight.
  const seed = useRef({ board, chat, notifications });
  useEffect(() => {
    const { board, chat, notifications } = seed.current;
    const stop = [
      connect(useTaskStore, 'kanban', ['columns'], board),
      connect(
        useChatStore,
        'chat',
        ['conversations', 'selectedConversationId', 'replyCursor'],
        chat
      ),
      connect(useNotificationStore, 'notifications', ['notifications'], notifications)
    ];
    return () => stop.forEach((fn) => fn());
  }, []);
  return null;
}
