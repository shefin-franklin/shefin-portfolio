'use client';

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
  const analytics = path === '/admin/tools' && search.get('tab') === 'analytics';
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
      const overview =
        path === '/admin/overview' && ['products', 'users', 'kanban'].some((t) => topics.has(t));
      const accounts =
        path === '/admin/authentication' && (topics.has('accounts') || topics.has('registration'));
      const settings =
        path.startsWith('/admin/settings/') &&
        topics.has(path.endsWith('/notifications') ? 'preferences' : (path.split('/').pop() ?? ''));
      if (overview || accounts || settings || topics.has('applications')) router.refresh();
      for (const topic of ['kanban', 'chat', 'notifications']) {
        if (topics.has(topic)) window.dispatchEvent(new Event('dashboard:sync:' + topic));
      }
    },
    appId,
    () => toast.error('Dashboard access ended. Sign in again to resume live updates.')
  );
  return null;
}
