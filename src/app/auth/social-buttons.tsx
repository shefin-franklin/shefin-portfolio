import { useSearchParams } from 'next/navigation';
import { Icons } from '@/components/icons';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import s from './auth.module.css';

const errors = new Map([
  ['invite', 'Registration is by invitation. Use your invitation email to finish account setup.'],
  [
    'owner',
    'Register your owner email using Sign up first. Then return here to connect your provider.'
  ],
  [
    'mismatch',
    'Your linked account and provider email differ. Sign in with your original email and check Security.'
  ],
  ['pending', 'Finish your pending email change or cancel it before signing in.'],
  ['verify', 'Verify your account using the password reset link before connecting a provider.'],
  ['cancelled', 'Sign-in cancelled. You can try again.'],
  ['expired', 'Sign-in expired. Start again in this browser.'],
  ['unavailable', 'The provider could not complete sign-in. Try again or use email.'],
  ['identity', 'Could not verify your primary email. Check your provider settings and try again.'],
  ['restricted', 'Account access is suspended. Contact the site owner.'],
  [
    'password',
    'Use your original provider, then set a password in Security before linking another provider.'
  ]
]);
export function SocialButtons({
  api,
  busy,
  base,
  returnSuffix,
  suffix,
  providers
}: {
  api: string;
  busy: boolean;
  base: string;
  returnSuffix: string;
  suffix: string;
  providers: string[];
}) {
  const reason = useSearchParams().get('social') ?? '';
  const message = errors.get(reason);
  return (
    <>
      {message && (
        <div role='alert' className={s.feedback}>
          <Icons.alertCircle aria-hidden size={18} />
          <div>
            {message}
            {reason === 'owner' && (
              <Link href={base + '/sign-up' + returnSuffix}>Sign up with email</Link>
            )}
            {(reason === 'verify' || reason === 'password') && (
              <Link href={base + '/forgot' + returnSuffix}>Request a password link</Link>
            )}
          </div>
        </div>
      )}
      {!!providers.length && (
        <div className={s.social}>
          {(['google', 'github'] as const)
            .filter((provider) => providers.includes(provider))
            .map((provider) => (
              <a
                aria-label={'Continue with ' + (provider === 'google' ? 'Google' : 'GitHub')}
                key={provider}
                className={buttonVariants({ variant: 'outline', size: 'lg' })}
                aria-disabled={busy}
                href={busy ? undefined : api + '/oauth/' + provider + '/start' + suffix}
              >
                {provider === 'google' ? <Icons.google /> : <Icons.github />}
                {provider === 'google' ? 'Google' : 'GitHub'}
              </a>
            ))}
          <div>or use email</div>
        </div>
      )}
    </>
  );
}
