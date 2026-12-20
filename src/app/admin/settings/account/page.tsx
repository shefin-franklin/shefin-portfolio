import { backend } from '@/lib/backend';
import { defaultAccount, accountSchema } from '@/features/settings/utils/settings-data';
import { AccountSettings } from '@/features/settings/components/account-settings';

export const metadata = {
  title: 'Dashboard: Account settings'
};

export default async function Page() {
  const [preferences, security] = await Promise.all([
    backend('/state/account'),
    backend<{ enabled: boolean; socialOnly: boolean }>('/auth/devices')
  ]);
  const parsed = accountSchema.safeParse(preferences);
  const values = parsed.success ? parsed.data : defaultAccount;
  return (
    <AccountSettings
      initial={values}
      factorEnabled={security.enabled}
      socialOnly={security.socialOnly}
    />
  );
}
