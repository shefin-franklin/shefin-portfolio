'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { IconCopy, IconArrowUpRight, IconUserCircle } from '@tabler/icons-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { authPaths, applicationHeaders, type Application } from '@/lib/applications';

type Member = {
  id: string;
  email: string;
  name: string;
  verified: boolean;
  admin: boolean;
  suspended: boolean;
};
export type AccountList = { items: Member[]; more: boolean };
const actions = {
  suspend: 'Suspend',
  restore: 'Restore',
  delete: 'Delete',
  revoke: 'Sign out everywhere'
};
export function AccountManager({
  current,
  items,
  more,
  page,
  q
}: AccountList & { current: Application; page: number; q: string }) {
  const { base } = authPaths(current);
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  async function manage(member: Member, action: keyof typeof actions) {
    if (
      !window.confirm(
        actions[action] +
          ' — ' +
          member.email +
          ' in ' +
          current.name +
          '?' +
          (action === 'delete' ? ' This permanently deletes the login account.' : '')
      )
    )
      return;
    setBusy(true);
    try {
      const res = await fetch('/api/admin/accounts/' + encodeURIComponent(member.id), {
        method: 'POST',
        headers: { ...applicationHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      if (!res.ok) throw Error();
      setStatus(
        action === 'revoke'
          ? 'All sessions ended.'
          : action === 'delete'
            ? 'Account deleted.'
            : 'Access updated.'
      );
      router.refresh();
    } catch {
      setStatus('Could not update this account. Refresh and try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className='space-y-6'>
      <div className='grid gap-3 sm:grid-cols-2'>
        {['sign-in', 'sign-up'].map((path) => {
          const href = base + '/' + path;
          const label = path === 'sign-in' ? 'Sign in' : 'Sign up';
          return (
            <div
              key={path}
              className='bg-card flex min-w-0 items-center justify-between gap-3 rounded-xl border p-4'
            >
              <div className='min-w-0'>
                <Link
                  className='inline-flex items-center gap-1 text-sm font-medium hover:underline'
                  href={href}
                  target='_blank'
                >
                  {label}
                  <IconArrowUpRight size={16} />
                </Link>
                <p title={href} className='text-muted-foreground truncate text-xs'>
                  {href}
                </p>
              </div>
              <Button
                variant='outline'
                size='icon'
                aria-label={'Copy ' + label + ' link'}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(location.origin + href);
                    setStatus(label + ' link copied.');
                  } catch {
                    setStatus(location.origin + href);
                  }
                }}
              >
                <IconCopy />
              </Button>
            </div>
          );
        })}
      </div>
      <section className='space-y-3'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <h2 className='font-semibold'>Login accounts</h2>
          <form className='flex min-w-0 gap-2'>
            <Input
              name='q'
              defaultValue={q}
              placeholder='Search name or email'
              aria-label='Search accounts'
              maxLength={254}
            />
            <Button type='submit' variant='outline'>
              Search
            </Button>
          </form>
        </div>
        <p role='status' className='text-muted-foreground text-sm wrap-anywhere'>
          {status ||
            'Accounts appear here after email verification. Directory entries in Users do not grant access.'}
        </p>
        <div className='bg-card divide-y rounded-xl border'>
          {!items.length && (
            <p className='text-muted-foreground p-8 text-center text-sm'>
              {q || page > 1
                ? 'No matching accounts.'
                : 'Share the sign-up link to register your first user.'}
            </p>
          )}
          {items.map((member) => (
            <div
              key={member.id}
              className='flex flex-wrap items-center justify-between gap-4 p-4 text-sm'
            >
              <div className='flex min-w-0 items-center gap-3'>
                <IconUserCircle className='text-muted-foreground shrink-0' size={28} />
                <div className='wrap-anywhere'>
                  <strong>{member.name}</strong>
                  <p className='text-muted-foreground'>{member.email}</p>
                </div>
              </div>
              <div className='flex flex-wrap items-center gap-2'>
                <span className='bg-muted rounded-full px-2.5 py-1 text-xs'>
                  {member.admin
                    ? 'Administrator'
                    : member.suspended
                      ? 'Suspended'
                      : member.verified
                        ? 'Verified'
                        : 'Unverified'}
                </span>
                {!member.admin &&
                  (['revoke', member.suspended ? 'restore' : 'suspend', 'delete'] as const).map(
                    (action) => (
                      <Button
                        key={action}
                        size='sm'
                        disabled={busy}
                        variant={action === 'delete' ? 'ghost' : 'outline'}
                        className={action === 'delete' ? 'text-destructive' : ''}
                        onClick={() => manage(member, action)}
                      >
                        {actions[action]}
                      </Button>
                    )
                  )}
              </div>
            </div>
          ))}
        </div>
        <div className='flex gap-2'>
          {[page - 1, page + 1].map(
            (n) =>
              n > 0 &&
              (n < page || more) && (
                <Link
                  key={n}
                  className={buttonVariants({ variant: 'outline' })}
                  href={'?q=' + encodeURIComponent(q) + '&page=' + n}
                >
                  {n < page ? 'Previous' : 'Next'}
                </Link>
              )
          )}
        </div>
      </section>
    </div>
  );
}
