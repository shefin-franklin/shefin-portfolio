'use client';
import { LoadingRing, LoadingStatus } from '@/components/loading-ring';
import { signInReturn } from '#shared/bookmarks';
import { fetchResponse, requestMessage } from '@/lib/http';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { useQuery } from '@tanstack/react-query';
import { authPaths, type Application } from '@/lib/applications';
import { buttonVariants } from '@/components/ui/button';

import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import styles from './auth.module.css';
import { useEffect, useId, useState, type ComponentProps, type SubmitEvent } from 'react';
import Link from 'next/link';
import { useResendTimer } from './use-resend-timer';
import { SocialButtons } from './social-buttons';
import { Icons } from '@/components/icons';
import { Showcase, BrandMark } from '@/components/showcase/showcase';
const copy = {
  login: ['Welcome back', 'Sign in to manage your links and QR codes.', 'Sign in'],
  signup: [
    'Create your account',
    'Save and manage your links and QR codes.',
    'Send verification code'
  ],
  forgot: ['Forgot your password?', 'Enter your email to request a reset link.', 'Send reset link'],
  reset: ['Choose a password', 'Your other sessions will be signed out.', 'Set password'],
  password: [
    'Password and security',
    'Changing your password signs out all other devices.',
    'Change password'
  ]
};
type FieldProps = ComponentProps<'input'> & { label: string; recovery?: string };
function Field({ label, recovery, type = 'text', ...props }: FieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const secret = type === 'password';
  return (
    <div className={styles.field}>
      <div className={styles.row}>
        <label htmlFor={id}>{label}</label>
        {recovery && <Link href={recovery}>Forgot password?</Link>}
      </div>
      <div className={styles.control}>
        <input {...props} id={id} required type={secret && visible ? 'text' : type} />
        {secret && (
          <button
            type='button'
            className={buttonVariants({ variant: 'ghost', size: 'icon' })}
            aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
            aria-controls={id}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <Icons.eyeOff size={18} /> : <Icons.eye size={18} />}
          </button>
        )}
      </div>
    </div>
  );
}

export function AuthForm({
  mode,
  returnTo,
  application,
  factorEnabled,
  onPasswordChanged
}: {
  mode: keyof typeof copy;
  returnTo?: string;
  application?: Application;
  factorEnabled?: boolean;
  onPasswordChanged?: () => void;
}) {
  const { api, base } = authPaths(application);
  // Never accept an arbitrary redirect from the query string.
  const tool = application ? '' : signInReturn(returnTo);
  const suffix = tool ? '?next=' + encodeURIComponent(tool) : '';
  const [newsletter, setNewsletter] = useState(false);
  const [passwordFactor, requirePasswordFactor] = useState(false);
  const [factor, showFactor] = useState(false);
  const [busy, pending] = useState(false);
  const [error, fail] = useState('');
  const [notice, inform] = useState('');
  const [title, description, action] = copy[mode];
  const register = mode === 'signup',
    login = mode === 'login',
    change = mode === 'password';
  const {
    data: registration,
    refetch: refreshRegistration,
    isError: settingsError
  } = useQuery({
    queryKey: ['registration', api],
    enabled: login || register,
    retry: false,
    queryFn: async () => {
      const response = await fetchResponse(api + '/registration', { cache: 'no-store' });
      if (!response.ok) throw Error('Registration settings unavailable');
      return (await response.json()) as { inviteOnly: boolean; providers?: string[] };
    }
  });
  const inviteOnly = registration?.inviteOnly;
  useLiveUpdates(login || register ? api + '/registration/updates' : null, () => {
    void refreshRegistration();
  });
  const [address, setAddress] = useState('');
  const [sandbox, setSandbox] = useState(false);
  const [code, setCode] = useState('');
  const { seconds, start } = useResendTimer();
  const [resetLink, setResetLink] = useState<'checking' | 'missing' | 'ready'>('checking');
  useEffect(() => {
    if (mode !== 'reset') return;
    function checkLink() {
      setResetLink(/^#[a-f0-9]{64}$/.test(window.location.hash) ? 'ready' : 'missing');
    }
    checkLink();
    window.addEventListener('hashchange', checkLink);
    return () => window.removeEventListener('hashchange', checkLink);
  }, [mode]);
  const verifying = register && !!address;
  const requesting = register && !verifying;
  async function requestCode(email: string) {
    pending(true);
    fail('');
    inform('');
    try {
      const response = await fetchResponse(api + '/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const result = await response.json().catch(() => ({}));
      if ((!response.ok || result?.ok !== true) && !result?.cooldown) {
        const fallback =
          response.status === 403
            ? 'The verification request was blocked. Open the main site and try again.'
            : response.status === 429
              ? 'Too many requests. Please wait before requesting another code.'
              : 'The verification service is unavailable. Please try again shortly.';
        fail(
          typeof result?.error === 'string'
            ? result.error
            : fallback + ' (HTTP ' + response.status + ')'
        );
        return;
      }
      setSandbox(result.sandbox === true);
      setAddress(email);
      start();
      if (response.ok) setCode('');
      if (result.cooldown) inform('Use the most recent code or wait a minute to resend.');
      else if (verifying) inform('New code sent. Use the latest email.');
    } catch (error) {
      fail(requestMessage(error, 'Unable to connect. Please try again.'));
    } finally {
      pending(false);
    }
  }

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || (verifying && code.length !== 6)) return;
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    fail('');
    inform('');

    if (verifying) {
      data.email = address;
      data.code = code;
    }
    if (data.confirm !== undefined && data.password !== data.confirm) {
      fail('The passwords do not match.');
      return;
    }
    if (requesting) {
      if (String(data.name).trim().length < 2) {
        fail('Enter at least two characters for your name.');
        return;
      }
      return requestCode(String(data.email).trim());
    }
    delete data.confirm;
    if (mode === 'reset') data.code = window.location.hash.slice(1);
    pending(true);
    try {
      const res = await fetchResponse(api + '/' + mode, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, ...(newsletter && { newsletter: true }) })
      });
      const result = await res.json().catch(() => ({}));
      if (change && result?.factorRequired) requirePasswordFactor(true);
      if (login && result?.factorRequired) {
        showFactor(true);
        if (!factor) return;
      }
      if (
        mode === 'reset' &&
        res.status === 400 &&
        result?.error === 'Invalid or expired reset link.'
      ) {
        setResetLink('missing');
        return;
      }
      if (!res.ok) {
        fail(
          (typeof result?.error === 'string' && result.error) ||
            (res.status === 429
              ? 'Too many attempts. Please try later.'
              : 'Unable to complete your request.')
        );
        return;
      }
      if (
        mode === 'forgot' || mode === 'reset'
          ? result?.ok !== true
          : typeof result?.admin !== 'boolean' || typeof result.email !== 'string'
      ) {
        fail('The server did not confirm your request. Check your account before trying again.');
        return;
      }
      if (mode === 'forgot')
        inform('If an account exists, a reset link will arrive shortly. Check your inbox.');
      else if (change) {
        form.reset();
        onPasswordChanged?.();
        inform('Password updated. Other sessions have ended.');
      } else
        window.location.replace(
          mode === 'reset'
            ? base + '/sign-in'
            : tool
              ? tool
              : result.admin
                ? '/admin'
                : base + '/account'
        );
    } catch (error) {
      fail(requestMessage(error, 'Unable to connect. Please try again.'));
    } finally {
      pending(false);
    }
  }
  if (mode === 'reset' && resetLink !== 'ready')
    return (
      <Showcase auth>
        <main className={styles.shell}>
          <div className={styles.form}>
            <div className={styles.mark}>
              <BrandMark />
            </div>
            {resetLink === 'checking' ? (
              <LoadingStatus>Checking your link…</LoadingStatus>
            ) : (
              <>
                <h1>Reset link unavailable</h1>
                <p>
                  Open the latest link in your email or request a new one. For an invitation, ask
                  the administrator to resend it.
                </p>
                <Link
                  className={buttonVariants({ size: 'lg', className: 'w-full' })}
                  href={base + '/forgot'}
                >
                  Request a reset link
                </Link>
                <p className={styles.switch}>
                  <Link href={base + '/sign-in'}>Back to sign in</Link>
                </p>
              </>
            )}
          </div>
        </main>
      </Showcase>
    );
  if (register && inviteOnly)
    return (
      <Showcase auth>
        <main className={styles.shell}>
          <div className={styles.form}>
            <h1>Invitation only</h1>
            <p>
              Contact the administrator of {application?.name ?? 'Portfolio'} for an invitation,
              then open the password setup link in your email.
            </p>
            <p className={styles.switch}>
              <Link href={base + '/sign-in' + suffix}>Sign in</Link>
            </p>
          </div>
        </main>
      </Showcase>
    );
  const form = (
    <form className={styles.form} onSubmit={submit} aria-busy={busy} data-register={requesting}>
      {!change && (
        <div className={styles.mark}>
          <BrandMark />
        </div>
      )}
      {application && !change && (
        <div className='mb-3 text-center font-medium wrap-anywhere text-muted-foreground'>
          {application.name}
        </div>
      )}
      {change ? (
        <h2>{title}</h2>
      ) : (
        <h1>{verifying ? 'Verify your email' : factor ? 'Confirm sign-in' : title}</h1>
      )}
      {verifying ? (
        <>
          <p className='wrap-anywhere'>
            {sandbox
              ? 'Open the Mailtrap sandbox to find the code for '
              : 'Enter the code sent to '}
            <strong>{address}</strong>. It expires in 10 minutes.
          </p>
          <InputOTP
            key={address}
            aria-label='Six-digit verification code'
            autoComplete='one-time-code'
            inputMode='numeric'
            pattern='[0-9]*'
            maxLength={6}
            value={code}
            onChange={setCode}
            containerClassName='justify-center'
            disabled={busy}
          >
            <InputOTPGroup>
              {Array.from({ length: 6 }, (_, index) => (
                <InputOTPSlot key={index} index={index} className='h-12 w-11 text-xl font-medium' />
              ))}
            </InputOTPGroup>
          </InputOTP>
          <div className='mt-3 flex justify-between text-sm'>
            <button
              type='button'
              className='cursor-pointer hover:underline'
              disabled={busy}
              onClick={() => {
                setAddress('');
                setCode('');
                fail('');
                inform('');
              }}
            >
              Edit details
            </button>
            <button
              type='button'
              className='cursor-pointer hover:underline disabled:opacity-60'
              disabled={busy || seconds > 0}
              onClick={() => requestCode(address)}
            >
              {seconds ? 'Resend in ' + seconds + 's' : 'Resend code'}
            </button>
          </div>
        </>
      ) : (
        <p>
          {factor
            ? 'Enter an authenticator code or a single-use recovery code.'
            : tool === '/auth/account' && login
              ? 'Sign in to manage your profile and devices.'
              : login && (tool.startsWith('/blog') || tool.startsWith('/projects'))
                ? 'Sign in to save posts and projects across your devices.'
                : tool && login
                  ? 'Sign in to continue to the ' +
                    (tool === '/link-in-bio'
                      ? 'link in bio builder.'
                      : tool === '/qr'
                        ? 'QR code generator.'
                        : 'URL shortener.')
                  : application && (register || login)
                    ? login
                      ? 'Sign in to continue.'
                      : 'Create an account to continue.'
                    : description}
        </p>
      )}
      {(login || register) && !verifying && !factor && (
        <SocialButtons
          api={api}
          busy={busy}
          base={base}
          returnSuffix={suffix}
          suffix={newsletter ? suffix + (suffix ? '&' : '?') + 'newsletter=1' : suffix}
          providers={registration?.providers ?? []}
        />
      )}
      {(register || login) && !verifying && !factor && settingsError && (
        <div role='status'>
          Sign-in options could not load.{' '}
          <button
            type='button'
            disabled={busy}
            className='underline'
            onClick={() => void refreshRegistration()}
          >
            Retry
          </button>
        </div>
      )}
      <fieldset hidden={verifying || factor} disabled={busy} className='min-w-0'>
        {register && (
          <Field
            label='Full name'
            name='name'
            autoComplete='name'
            minLength={2}
            maxLength={50}
            placeholder='Alex Morgan'
          />
        )}
        {(register || login || mode === 'forgot') && (
          <Field
            label='Email address'
            name='email'
            type='email'
            autoComplete='email'
            maxLength={254}
            placeholder='you@example.com'
          />
        )}
        {change && (
          <Field
            label='Current password'
            name='current'
            type='password'
            autoComplete='current-password'
          />
        )}
        {mode !== 'forgot' && (
          <Field
            label={login || register ? 'Password' : 'New password'}
            name='password'
            type='password'
            recovery={login ? base + '/forgot' + suffix : undefined}
            autoComplete={login ? 'current-password' : 'new-password'}
            minLength={12}
            maxLength={128}
            placeholder={login ? 'Enter your password' : 'At least 12 characters'}
          />
        )}
        {!login && mode !== 'forgot' && (
          <Field
            label='Confirm password'
            name='confirm'
            type='password'
            autoComplete='new-password'
            maxLength={128}
            placeholder='Repeat your password'
          />
        )}
      </fieldset>
      {((login && factor) || (change && (factorEnabled || passwordFactor))) && (
        <Field
          label='Authenticator or recovery code'
          name='factor'
          disabled={busy}
          autoComplete='one-time-code'
          maxLength={48}
        />
      )}
      {factor && (
        <button
          className='mt-3 text-sm underline'
          type='button'
          disabled={busy}
          onClick={() => {
            showFactor(false);
            fail('');
          }}
        >
          Use a different account
        </button>
      )}
      {!application && (login || register) && (
        <label className={styles.newsletter}>
          <input
            type='checkbox'
            disabled={busy}
            checked={newsletter}
            onChange={(e) => setNewsletter(e.target.checked)}
          />
          Email me new posts and projects
        </label>
      )}
      {error && <div role='alert'>{error}</div>}
      {notice && <div role='status'>{notice}</div>}
      <button
        className={buttonVariants({ size: 'lg', className: styles.submit })}
        disabled={busy || (verifying && code.length !== 6)}
      >
        {busy && <LoadingRing />}{' '}
        {busy ? 'Please wait…' : verifying ? 'Verify and create account' : action}
      </button>
      {(login || register) && (
        <p className={styles.agreement}>
          By {login ? 'signing in' : 'creating an account'}, you agree to our{' '}
          <Link href='/terms-of-service' target='_blank' rel='noopener'>
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link href='/privacy-policy' target='_blank' rel='noopener'>
            Privacy Policy
          </Link>
          .
        </p>
      )}
      {!factor && !change && !(login && inviteOnly) && (
        <p className={styles.switch}>
          {login ? 'Don’t have an account? ' : register ? 'Already have an account? ' : ''}
          <Link href={base + (login ? '/sign-up' : '/sign-in') + suffix}>
            {login ? 'Sign up' : 'Sign in'}
          </Link>
        </p>
      )}
    </form>
  );
  if (change) return form;
  return (
    <Showcase auth>
      <main className={styles.shell}>{form}</main>
    </Showcase>
  );
}
