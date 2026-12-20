import { fetchResponse } from '@/lib/http';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { apiOrigin } from '@/lib/api-origin';
import { AuthForm } from '@/features/authentication/auth-form';
import { Account } from '@/features/authentication/account/workspace';

const modes = {
  'sign-up': 'signup',
  'sign-in': 'login',
  forgot: 'forgot',
  reset: 'reset'
} as const;
export default async function ApplicationAccess({
  params
}: {
  params: Promise<{ appId: string; action: string }>;
}) {
  const { appId, action } = await params;
  if (!z.uuid().safeParse(appId).success || (action !== 'account' && !Object.hasOwn(modes, action)))
    notFound();
  const response = await fetchResponse(apiOrigin + '/api/apps/' + appId, { cache: 'no-store' });
  if (response.status === 404) notFound();
  if (!response.ok) throw Error('Application unavailable');
  const application = await response.json();
  if (action === 'account') return <Account key={appId} application={application} />;
  return (
    <AuthForm
      key={appId + action}
      mode={modes[action as keyof typeof modes]}
      application={application}
    />
  );
}
