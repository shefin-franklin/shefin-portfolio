'use client';
import { useEffect } from 'react';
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
  return store.subscribe((next, prev) => {
    if (fields.every((k) => next[k] === prev[k])) return;
    const values = Object.fromEntries(fields.map((k) => [k, next[k]]));
    queue = queue
      .then(async () => {
        await saveSettings(key, values);
      })
      .catch(() => {
        toast.error('Unable to save ' + key + '. Check your connection.');
      });
  });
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
  useEffect(() => {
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
  }, [board, chat, notifications]);
  return null;
}
