import { getApplications } from '@/lib/backend';
import NotificationsPage from '@/features/notifications/components/notifications-page';

export const metadata = {
  title: 'Dashboard: Notifications'
};

export default async function Page() {
  return <NotificationsPage portfolio={(await getApplications()).current.id === 'portfolio'} />;
}
