import { backend } from '@/lib/backend';
import { defaultAccount, accountSchema } from '@/features/settings/utils/settings-data';
import { AccountSettings } from '@/features/settings/components/account-settings';

export const metadata = {
  title: 'Dashboard: Account settings'
};

export default async function Page() {
  const parsed = accountSchema.safeParse(await backend('/state/account'));
  const values = parsed.success ? parsed.data : defaultAccount;
  const initial = values;
  return <AccountSettings initial={initial} />;
}
