import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { useNotificationStore, type Notification } from './store';

const actionRoutes: Record<string, string> = {
  view: '/admin/overview',
  'view-product': '/admin/product',
  billing: '/admin/overview',
  open: '/admin/kanban',
  'open-chat': '/admin/chat',
  reviews: '/admin/reviews',
  activity: '/admin/tools?tab=activity',
  inbox: '/admin/tools?tab=inbox'
};
export function actionRoute(action: string, id: string) {
  return action === 'inbox'
    ? actionRoutes.inbox + '&message=' + encodeURIComponent(id)
    : actionRoutes[action];
}
type Notice = {
  id: string;
  event: string;
  at: string;
  actor?: string;
  status: number;
  read: boolean;
  destination?: 'reviews' | 'activity' | 'inbox';
};
const labels = { reviews: 'Earlier submissions', activity: 'View activity', inbox: 'Open inbox' };
const path = '/admin/tools/notices';
const queryKey = ['tools', 'notices'];
export function useFeed(portfolio: boolean) {
  const saved = useNotificationStore();
  const client = useQueryClient();
  const feed = useQuery({
    queryKey,
    queryFn: () => apiClient<Notice[]>(path),
    enabled: portfolio,
    refetchInterval: 60000,
    retry: false,
    gcTime: 0
  });
  const read = useMutation({
    mutationFn: (ids: string[]) =>
      apiClient(path, { method: 'PATCH', body: JSON.stringify({ ids }) }),
    onSuccess: (_, ids) => {
      client.setQueryData<Notice[]>(queryKey, (current) =>
        current?.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n))
      );
      void client.invalidateQueries({ queryKey });
    },
    onError: () => toast.error('Could not update notifications. Please try again.')
  });
  if (!portfolio) return { ...saved, problem: '' };
  const notifications: Notification[] = (feed.data ?? []).map(
    ({ id, actor, event, at, read, destination, status }) => ({
      id,
      title: event,
      createdAt: at,
      status: read ? 'read' : 'unread',
      body: actor ?? (status >= 400 ? 'Check the latest service status.' : 'Portfolio update'),
      actions: destination
        ? [{ id: destination, label: labels[destination], type: 'redirect' }]
        : []
    })
  );
  const unread = notifications.filter((n) => n.status === 'unread').map((n) => n.id);
  return {
    notifications,
    unreadCount: () => unread.length,
    markAsRead: (id: string) => {
      if (unread.includes(id)) read.mutate([id]);
    },
    markAllAsRead: () => {
      if (unread.length) read.mutate(unread);
    },
    problem: feed.error
      ? 'Unable to refresh notifications. Retrying…'
      : feed.isPending
        ? 'Loading notifications…'
        : ''
  };
}
