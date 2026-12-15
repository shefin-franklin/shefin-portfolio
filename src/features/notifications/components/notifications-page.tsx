'use client';

import { Icons } from '@/components/icons';
import PageContainer from '@/components/layout/page-container';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '@/components/ui/empty';
import { NotificationCard } from '@/components/ui/notification-card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useRouter } from 'next/navigation';
import { useFeed, actionRoute } from '../utils/use-feed';

export default function NotificationsPage({ portfolio }: { portfolio: boolean }) {
  const { notifications, markAsRead, markAllAsRead, unreadCount, problem } = useFeed(portfolio);
  const router = useRouter();
  const count = unreadCount();

  const unreadNotifications = notifications.filter((n) => n.status === 'unread');
  const readNotifications = notifications.filter((n) => n.status === 'read');

  const renderList = (
    items: typeof notifications,
    empty: { title: string; description: string }
  ) => {
    if (items.length === 0) {
      return (
        <Empty className='border py-16'>
          <EmptyHeader>
            <EmptyMedia variant='icon'>
              <Icons.notification />
            </EmptyMedia>
            <EmptyTitle>{empty.title}</EmptyTitle>
            <EmptyDescription>{empty.description}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }

    return (
      <div className='flex flex-col gap-0.5 rounded-xl border p-1'>
        {items.map((notification) => (
          <NotificationCard
            className='wrap-anywhere'
            key={notification.id}
            id={notification.id}
            title={notification.title}
            body={notification.body}
            status={notification.status}
            createdAt={notification.createdAt}
            actions={notification.actions}
            onMarkAsRead={markAsRead}
            onAction={(notifId, actionId) => {
              const route = actionRoute(actionId, notifId);
              if (route) {
                markAsRead(notifId);
                router.push(route);
              }
            }}
          />
        ))}
      </div>
    );
  };

  return (
    <PageContainer
      pageTitle='Notifications'
      pageDescription='View and manage all your notifications.'
      pageHeaderAction={
        count > 0 ? (
          <Button variant='outline' size='sm' onClick={markAllAsRead}>
            Mark all as read
          </Button>
        ) : undefined
      }
    >
      {problem && <p role='status'>{problem}</p>}
      <Tabs defaultValue='all'>
        <TabsList>
          <TabsTrigger value='all'>All ({notifications.length})</TabsTrigger>
          <TabsTrigger value='unread'>Unread ({unreadNotifications.length})</TabsTrigger>
          <TabsTrigger value='read'>Read ({readNotifications.length})</TabsTrigger>
        </TabsList>
        <TabsContent value='all' className='mt-4'>
          {renderList(notifications, {
            title: 'No notifications yet',
            description: 'Updates will appear here as they arrive.'
          })}
        </TabsContent>
        <TabsContent value='unread' className='mt-4'>
          {renderList(unreadNotifications, {
            title: 'You’re all caught up',
            description: 'No unread notifications. New ones will appear here.'
          })}
        </TabsContent>
        <TabsContent value='read' className='mt-4'>
          {renderList(readNotifications, {
            title: 'Nothing read yet',
            description: 'Notifications you mark as read move here.'
          })}
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
