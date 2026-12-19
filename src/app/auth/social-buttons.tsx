import { useSearchParams } from 'next/navigation';
import { IconBrandGoogle, IconBrandGithub } from '@tabler/icons-react';
import { buttonVariants } from '@/components/ui/button';
import s from './auth.module.css';

const errors = new Map([
  ['cancelled', 'Sign-in cancelled. You can try again.'],
  ['expired', 'Sign-in expired. Start again in this browser.'],
  ['identity', 'Could not verify your primary email. Check your provider settings and try again.'],
  [
    'restricted',
    'This account cannot use that sign-in method. Try signing in with email or contact the site owner.'
  ],
  [
    'password',
    'Use your original provider, then set a password in Security before linking another provider.'
  ]
]);
export function SocialButtons({
  api,
  suffix,
  providers
}: {
  api: string;
  suffix: string;
  providers: string[];
}) {
  const message = errors.get(useSearchParams().get('social') ?? '');
  return (
    <>
      {message && <div role='alert'>{message}</div>}
      {!!providers.length && (
        <div className={s.social}>
          {(['google', 'github'] as const)
            .filter((provider) => providers.includes(provider))
            .map((provider) => (
              <a
                key={provider}
                className={buttonVariants({ variant: 'outline', size: 'lg' })}
                href={api + '/oauth/' + provider + '/start' + suffix}
              >
                {provider === 'google' ? <IconBrandGoogle /> : <IconBrandGithub />}
                Continue with {provider === 'google' ? 'Google' : 'GitHub'}
              </a>
            ))}
          <div>or use email</div>
        </div>
      )}
    </>
  );
}
