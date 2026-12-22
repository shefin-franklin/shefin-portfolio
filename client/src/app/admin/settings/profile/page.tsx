import { backend } from '@/lib/backend';
import { profileSchema } from '@/features/settings/utils/settings-data';
import { ProfileSettings } from '@/features/settings/components/profile-settings';

export const metadata = {
  title: 'Dashboard: Profile settings'
};

export default async function Page() {
  const [profile, me] = await Promise.all([
    backend('/state/profile'),
    backend<{ name: string; email: string }>('/auth/me')
  ]);
  // Show legacy addresses as editable text. Enforce the new website rules on save.
  const parsed = profileSchema.omit({ website: true }).safeParse(profile);
  const website =
    profile &&
    typeof profile === 'object' &&
    'website' in profile &&
    typeof profile.website === 'string'
      ? profile.website
      : '';
  const initial = {
    ...(parsed.success ? parsed.data : { name: me.name, bio: '', username: 'member' }),
    website,
    email: me.email
  };
  return <ProfileSettings initial={initial} />;
}
