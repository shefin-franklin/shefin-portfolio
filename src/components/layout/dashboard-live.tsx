'use client';

import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { toast } from 'sonner';
const reports: Record<string, string[]> = {
  portfolio: ['history', 'bin', 'schedule', 'search'],
  inbox: ['inbox', 'notices'],
  activity: ['activity'],
  appActivity: ['activity'],
  applications: ['activity'],
  analytics: ['analytics'],
  notices: ['notices'],
  receipts: ['notices'],
  devices: ['devices'],
  screens: ['screens']
};

export function DashboardLive({ appId }: { appId: string }) {
  const client = useQueryClient();
  const path = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  const overview = path === '/admin/overview';
  const analytics = overview || (path === '/admin/tools' && search.get('tab') === 'analytics');
  const trafficTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      clearTimeout(trafficTimer.current);
      trafficTimer.current = undefined;
    },
    []
  );
  useLiveUpdates(
    analytics ? '/api/admin/updates?analytics=1' : '/api/admin/updates',
    (topics) => {
      const tools = new Set([...topics].flatMap((topic) => reports[topic] ?? []));
      // Inbox deep links have their own query keys. Leave unrelated forms mounted.
      void client.invalidateQueries({
        predicate: ({ queryKey: [key, view] }) => {
          if (key === 'tools') return tools.has(String(view).split('?')[0]);
          if (key === 'users' || key === 'products') return topics.has(key) && view === 'list';
          return false;
        }
      });
      if (
        overview &&
        ['portfolio', 'inbox', 'accounts', 'registration'].some((t) => topics.has(t))
      ) {
        void client.invalidateQueries({ queryKey: ['dashboard'] });
      } else if (overview && topics.has('analytics')) {
        // Batch visitor bursts without delaying inbox or publication changes.
        trafficTimer.current ??= setTimeout(() => {
          trafficTimer.current = undefined;
          void client.invalidateQueries({ queryKey: ['dashboard'] });
        }, 2000);
      }
      const accounts =
        path === '/admin/authentication' && (topics.has('accounts') || topics.has('registration'));
      const settings =
        path.startsWith('/admin/settings/') &&
        topics.has(path.endsWith('/notifications') ? 'preferences' : (path.split('/').pop() ?? ''));
      if (accounts || settings) router.refresh();
      for (const topic of ['kanban', 'chat', 'notifications']) {
        if (topics.has(topic)) window.dispatchEvent(new Event('dashboard:sync:' + topic));
      }
    },
    appId,
    () => toast.error('Dashboard access ended. Sign in again to resume live updates.')
  );
  return null;
}
