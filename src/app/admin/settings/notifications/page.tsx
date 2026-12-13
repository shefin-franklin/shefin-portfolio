import { backend } from '@/lib/backend';
import { defaultNotifications, notificationsSchema } from '@/features/settings/utils/settings-data';
import { NotificationSettings } from '@/features/settings/components/notification-settings';

export const metadata = {
  title: 'Dashboard: Notification settings'
};

export default async function Page() {
  const parsed = notificationsSchema.safeParse(await backend('/state/preferences'));
  const values = parsed.success ? parsed.data : defaultNotifications;
  const initial = values;
  return <NotificationSettings initial={initial} />;
}
