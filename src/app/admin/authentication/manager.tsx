'use client';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell
} from '@/components/ui/table';
import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icons } from '@/components/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import { PaginationControls } from '@/components/data-table/data-table-pagination';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { authPaths, type Application } from '@/lib/applications';
import { AccountDialog } from '@/features/authentication/account-dialog';
import {
  displayDate,
  labels,
  type AccountList,
  type Action,
  type Intent
} from '@/features/authentication/actions';

type Props = AccountList & {
  current: Application;
  page: number;
  pageSize: number;
  q: string;
  status: string;
  order: 'asc' | 'desc';
};
export function AccountManager({
  current,
  limited,
  items,
  page,
  pageSize,
  q,
  status,
  order,
  counts,
  total,
  delivery,
  inviteOnly,
  more
}: Props) {
  const { base } = authPaths(current);
  const router = useRouter();
  const [intent, setIntent] = useState<Intent>();
  const [demo, setDemo] = useState('');
  const [issuing, setIssuing] = useState(false);
  useEffect(() => {
    if (!demo) return;
    const timeout = setTimeout(() => setDemo(''), 900000);
    return () => clearTimeout(timeout);
  }, [demo]);
  const [notice, setNotice] = useState('');
  const [expanded, expand] = useState('');
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const visible = items.filter((item) => selected.has(item.id)).length;
  function toggle(ids: string[], checked: boolean) {
    setSelected((previous) => {
      const next = new Set(previous);
      for (const id of ids) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }
  const disabled = delivery === 'off';
  const href = (filter: string, n = 1, size = pageSize, sort = order) =>
    '?' +
    new URLSearchParams({
      order: sort,
      status: filter,
      page: String(n),
      pageSize: String(size),
      q
    });
  const totals = { all: counts.active + counts.pending + counts.suspended, ...counts };
  async function copy(path: string) {
    try {
      await navigator.clipboard.writeText(location.origin + path);
      setNotice('Link copied.');
    } catch {
      setNotice(location.origin + path);
    }
  }
  return (
    <div className='space-y-5'>
      <div className='bg-card rounded-xl border'>
        <div className='flex flex-wrap items-center justify-between gap-4 p-4'>
          <div className='flex items-center gap-3'>
            <div className='bg-muted grid size-10 shrink-0 place-items-center rounded-lg'>
              <Icons.lock size={20} />
            </div>
            <div>
              <h2 className='text-sm font-semibold'>
                {inviteOnly ? 'Invitation only' : 'Open registration'}
              </h2>
              <p className='text-muted-foreground text-xs'>
                {disabled
                  ? 'Email unavailable · Configure Mailtrap and APP_ORIGIN'
                  : delivery === 'sandbox'
                    ? 'Mailtrap sandbox · Emails stay in the test inbox'
                    : 'Mailtrap · Live sending configured'}
              </p>
            </div>
          </div>
          {!limited && (
            <Button
              size='sm'
              variant='outline'
              onClick={() => setIntent({ action: 'registration' })}
            >
              <Icons.settings />
              Registration settings
            </Button>
          )}
        </div>
        <div className='flex flex-wrap gap-x-5 gap-y-2 border-t px-4 py-2'>
          {(inviteOnly ? ['sign-in', 'forgot'] : ['sign-in', 'sign-up', 'forgot']).map((path) => {
            const url = base + '/' + path;
            const label =
              path === 'sign-in' ? 'Sign in' : path === 'sign-up' ? 'Sign up' : 'Forgot password';
            return (
              <div key={url} className='flex items-center gap-1'>
                <Link
                  className='inline-flex items-center gap-1 text-sm hover:underline'
                  href={url}
                  target='_blank'
                >
                  {label}
                  <Icons.externalLink size={14} />
                </Link>
                <Button
                  variant='ghost'
                  size='icon-sm'
                  aria-label={'Copy ' + label + ' link'}
                  onClick={() => copy(url)}
                >
                  <Icons.copy />
                </Button>
              </div>
            );
          })}
        </div>
      </div>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h2 className='text-lg font-semibold'>Login accounts</h2>
        {current.id === 'portfolio' && (
          <div className='flex flex-wrap items-center gap-3'>
            <Button
              type='button'
              variant='outline'
              disabled={issuing}
              onClick={async () => {
                setIssuing(true);
                setNotice('');
                try {
                  const response = await fetch('/api/admin/demo', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: '{}'
                  });
                  if (!response.ok) throw Error();
                  setDemo((await response.json()).code);
                } catch {
                  setNotice('Cannot issue a demo code. Try again later.');
                } finally {
                  setIssuing(false);
                }
              }}
            >
              Create demo code
            </Button>
            {demo && (
              <div role='status' className='text-sm'>
                <code className='select-all'>{demo}</code>
                <p>
                  One use within 15 minutes at{' '}
                  <Link className='underline' href='/auth/demo'>
                    Demo login
                  </Link>
                </p>
              </div>
            )}
          </div>
        )}
        {!limited && (
          <Button disabled={disabled} onClick={() => setIntent({ action: 'create' })}>
            <Icons.add />
            Create account
          </Button>
        )}
      </div>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex flex-wrap gap-1'>
          {Object.entries(totals).map(([filter, count]) => (
            <Link
              key={filter}
              href={href(filter)}
              aria-current={filter === status ? 'page' : undefined}
              className={cn(
                buttonVariants({ size: 'sm', variant: status === filter ? 'secondary' : 'ghost' })
              )}
            >
              {filter[0].toUpperCase() + filter.slice(1)}{' '}
              <span className='text-muted-foreground tabular-nums'>{count}</span>
            </Link>
          ))}
        </div>
        <form role='search' className='flex min-w-0 gap-2'>
          <input type='hidden' name='pageSize' value={pageSize} />
          <input type='hidden' name='order' value={order} />
          <input type='hidden' name='status' value={status} />
          <Input
            aria-label='Search accounts'
            placeholder='Name or email'
            name='q'
            type='search'
            maxLength={254}
            defaultValue={q}
          />
          <Button variant='outline' size='icon' aria-label='Search' type='submit'>
            <Icons.search />
          </Button>
          {q && (
            <Link
              className={cn(buttonVariants({ variant: 'ghost' }))}
              href={'?status=' + status + '&pageSize=' + pageSize + '&order=' + order}
            >
              Clear
            </Link>
          )}
        </form>
      </div>
      <div className='flex flex-wrap gap-2 justify-between items-center text-sm text-muted-foreground'>
        <span role='status'>{notice || total + (total === 1 ? ' account' : ' accounts')}</span>
        {selected.size > 0 && (
          <Button size='sm' variant='ghost' onClick={() => setSelected(new Set())}>
            Clear selection
          </Button>
        )}
      </div>
      <div className='overflow-hidden rounded-lg border'>
        <Table aria-label='Login accounts'>
          <TableHeader className='bg-muted'>
            <TableRow>
              <TableHead scope='col' className='w-10 pl-4'>
                <Checkbox
                  aria-label='Select page'
                  disabled={!items.length}
                  checked={items.length > 0 && visible === items.length}
                  indeterminate={visible > 0 && visible < items.length}
                  onCheckedChange={(checked) =>
                    toggle(
                      items.map((item) => item.id),
                      checked
                    )
                  }
                />
              </TableHead>
              <TableHead scope='col' aria-sort={order === 'asc' ? 'ascending' : 'descending'}>
                <Link
                  href={href(status, 1, pageSize, order === 'asc' ? 'desc' : 'asc')}
                  className='inline-flex items-center gap-2'
                >
                  Name{' '}
                  {order === 'asc' ? (
                    <Icons.chevronUp size={15} />
                  ) : (
                    <Icons.chevronDown size={15} />
                  )}
                </Link>
              </TableHead>
              <TableHead scope='col' className='hidden md:table-cell'>
                Role
              </TableHead>
              <TableHead scope='col' className='hidden sm:table-cell'>
                Status
              </TableHead>
              <TableHead scope='col' className='hidden xl:table-cell'>
                Last sign-in
              </TableHead>
              <TableHead scope='col' className='hidden lg:table-cell text-center'>
                Sessions
              </TableHead>
              <TableHead scope='col' className='text-right pr-4'>
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!items.length && (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className='text-muted-foreground py-10 text-center whitespace-normal'
                >
                  {totals.all
                    ? 'No matching accounts.'
                    : 'Create an account to send your first invitation.'}
                </TableCell>
              </TableRow>
            )}
            {items.map((member) => {
              const open = expanded === member.id;
              const roleLabel = member.admin
                ? 'Owner'
                : current.id === 'portfolio'
                  ? (member.access ?? 'Member') +
                    (member.requestedAccess ? ' → ' + member.requestedAccess + ' (pending)' : '')
                  : member.role || '—';
              const actions: Action[] = ['edit'];
              if (member.verified && !member.invited) actions.push('message', 'warning');
              if (
                !member.verified &&
                !member.suspended &&
                (!member.pendingEmail || member.pendingEmail === member.email)
              )
                actions.push('verify');
              if (!member.suspended) {
                if (member.invited || member.pendingEmail) actions.push('resend');
                if (!member.invited && member.pendingEmail) actions.push('cancel');
                if (!member.invited) actions.push('reset');
                if (member.sessions) actions.push('revoke');
              }
              actions.push(member.suspended ? 'restore' : 'suspend', 'delete');
              if (limited) {
                const protectedRole =
                  !!member.requestedAccess || ['Admin', 'Manager'].includes(member.access ?? '');
                actions.splice(
                  0,
                  actions.length,
                  ...actions.filter(
                    (a) =>
                      !protectedRole &&
                      (['verify', 'reset', 'warning'].includes(a) ||
                        (a === 'resend' &&
                          member.invited &&
                          (!member.pendingEmail || member.pendingEmail === member.email)))
                  )
                );
              }
              const badge = (
                <Badge variant={member.suspended ? 'destructive' : 'secondary'}>
                  {member.suspended
                    ? 'Suspended'
                    : member.invited
                      ? member.approvedBy
                        ? 'Verified · setup pending'
                        : 'Pending'
                      : member.verified
                        ? member.approvedBy
                          ? 'Staff verified'
                          : 'Verified'
                        : 'Unverified'}
                </Badge>
              );
              return (
                <Fragment key={member.id}>
                  <TableRow data-state={selected.has(member.id) ? 'selected' : undefined}>
                    <TableCell className='pl-4'>
                      <Checkbox
                        aria-label={'Select ' + member.email}
                        checked={selected.has(member.id)}
                        onCheckedChange={(checked) => toggle([member.id], checked)}
                      />
                    </TableCell>
                    <TableCell className='py-3 whitespace-normal'>
                      <div className='flex gap-3 items-center'>
                        <span
                          className='bg-muted hidden sm:grid size-9 shrink-0 place-items-center rounded-full font-medium'
                          aria-hidden
                        >
                          {member.name.slice(0, 1).toUpperCase()}
                        </span>
                        <div className='wrap-anywhere'>
                          <div className='font-medium'>{member.name}</div>
                          <div className='text-muted-foreground text-xs'>{member.email}</div>
                          {member.pendingEmail && !member.invited && (
                            <div className='text-muted-foreground text-xs'>
                              Awaiting confirmation · {member.pendingEmail}
                            </div>
                          )}
                          <div className='sm:hidden mt-1'>{badge}</div>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className='hidden md:table-cell capitalize'>{roleLabel}</TableCell>
                    <TableCell className='hidden sm:table-cell'>{badge}</TableCell>
                    <TableCell className='hidden xl:table-cell'>
                      {displayDate(member.lastLogin)}
                    </TableCell>
                    <TableCell className='hidden lg:table-cell text-center'>
                      {member.sessions}
                    </TableCell>
                    <TableCell className='text-right pr-4'>
                      <Button
                        variant='outline'
                        size='sm'
                        aria-expanded={open}
                        onClick={() => expand(open ? '' : member.id)}
                      >
                        {member.admin || member.self || !actions.length ? 'Details' : 'Manage'}
                        {open ? <Icons.chevronUp /> : <Icons.chevronDown />}
                      </Button>
                    </TableCell>
                  </TableRow>
                  {open && (
                    <TableRow>
                      <TableCell colSpan={7} className='whitespace-normal'>
                        <div className='bg-muted/40 space-y-4 rounded-lg border p-3'>
                          <dl className='flex flex-wrap gap-x-8 gap-y-3 text-xs'>
                            {[
                              ['Role', roleLabel],
                              ...(member.grantedBy ? [['Approved by', member.grantedBy]] : []),
                              ['Sessions', String(member.sessions)],
                              ['Created', displayDate(member.createdAt)],
                              ['Last sign-in', displayDate(member.lastLogin)],
                              [
                                'Email',
                                member.verified && !member.approvedBy ? 'Verified' : 'Unconfirmed'
                              ],
                              ...(member.approvedBy
                                ? [['Account verified by', member.approvedBy]]
                                : []),
                              ...(member.expires
                                ? [
                                    [
                                      'Setup link expires',
                                      new Date(member.expires).toLocaleString('en-GB', {
                                        timeZone: 'UTC'
                                      }) + ' UTC'
                                    ]
                                  ]
                                : [])
                            ].map(([key, value]) => (
                              <div key={key}>
                                <dt className='text-muted-foreground'>{key}</dt>
                                <dd className='mt-1 font-medium'>{value}</dd>
                              </div>
                            ))}
                          </dl>
                          {member.admin || member.self || !actions.length ? (
                            <p className='text-muted-foreground'>
                              No actions available for this account.
                            </p>
                          ) : (
                            <div className='flex flex-wrap gap-2'>
                              {actions.map((action) => (
                                <Button
                                  key={action}
                                  size='sm'
                                  variant={action === 'delete' ? 'destructive' : 'outline'}
                                  disabled={
                                    disabled &&
                                    ['message', 'warning', 'resend', 'reset'].includes(action)
                                  }
                                  onClick={() => setIntent({ action, member })}
                                >
                                  {action === 'message' && <Icons.mail />}
                                  {action === 'edit' && <Icons.edit />}
                                  {action === 'delete' && <Icons.trash />}
                                  {labels[action]}
                                </Button>
                              ))}
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <PaginationControls
        pageIndex={page - 1}
        pageSize={pageSize}
        pageCount={Math.max(1, Math.ceil(total / pageSize))}
        pageSizeOptions={[10, 20, 30, 40, 50]}
        selectedRowCount={selected.size}
        visibleSelectedRowCount={visible}
        canPreviousPage={page > 1}
        canNextPage={more}
        onPageChange={(index) => router.push(href(status, index + 1))}
        onPageSizeChange={(size) => router.push(href(status, 1, size))}
      />
      {intent && (
        <AccountDialog
          intent={intent}
          current={current}
          inviteOnly={inviteOnly}
          delivery={delivery}
          close={() => setIntent(undefined)}
          done={(message) => {
            if (intent.action === 'delete') setSelected(new Set());
            setNotice(message);
            setIntent(undefined);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
