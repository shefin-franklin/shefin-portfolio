'use client';

import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Icons } from '@/components/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import { requestMessage } from '@/lib/http';
import { accountRequest } from '../authentication/account/api';
import { useToolMember } from '../tools/member';

type Change = { member: string } & ({ path: string; saved: boolean } | { clear: string[] });

export function useBookmarkChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: Change) => accountRequest('/api/auth/bookmarks', 'PATCH', change),
    retry: false,
    networkMode: 'always',
    onSettled: async () => {
      // A timeout can follow a successful database write. Reconcile both views
      // without replaying the change or writing into a new account's cache.
      await Promise.all([
        client.invalidateQueries({ queryKey: ['tool-session'] }),
        client.invalidateQueries({ queryKey: ['account', '/api/auth', 'overview'] })
      ]);
    }
  });
}

export function useBookmarks() {
  // Use the header's existing session and live connection for the whole collection.
  const { member, failed, refresh } = useToolMember('mirror');
  const change = useBookmarkChange();
  const paths = new Set(failed ? [] : member?.bookmarks);
  return { member, failed, refresh, paths, change };
}

type Bookmarks = ReturnType<typeof useBookmarks>;

export function BookmarkButton({
  bookmarks,
  path,
  title,
  compact = false
}: {
  bookmarks: Bookmarks;
  path: string;
  title: string;
  compact?: boolean;
}) {
  const { member, failed, refresh, paths, change } = bookmarks;
  const size = compact ? 'icon' : 'default';
  const saved = paths.has(path);
  const busy = change.isPending && 'path' in change.variables && change.variables.path === path;
  const Icon = saved ? Icons.bookmarked : Icons.bookmark;
  const label = (saved ? 'Remove from saved' : 'Save') + ' · ' + title;
  if (failed)
    return (
      <Button
        size={size}
        variant='outline'
        aria-label='Retry account check'
        onClick={() => void refresh()}
      >
        <Icons.refresh aria-hidden />
        {!compact && 'Retry'}
      </Button>
    );
  if (member === null)
    return (
      <Link
        prefetch={false}
        href={{ pathname: '/auth/sign-in', query: { next: path } }}
        title='Sign in to save'
        aria-label={'Sign in to save · ' + title}
        className={buttonVariants({ size, variant: 'outline' })}
      >
        <Icons.bookmark aria-hidden />
        {!compact && 'Save'}
      </Link>
    );
  return (
    <Button
      size={size}
      variant={saved ? 'secondary' : 'outline'}
      disabled={!member || change.isPending}
      title={saved ? 'Remove from saved' : 'Save for later'}
      aria-label={label}
      aria-pressed={saved}
      aria-busy={busy}
      onClick={() => member && change.mutate({ member: member.id, path, saved: !saved })}
    >
      {busy ? <Icons.spinner className='animate-spin' aria-hidden /> : <Icon aria-hidden />}
      {!compact && (saved ? 'Saved' : 'Save')}
    </Button>
  );
}

export function BookmarkError({ bookmarks }: { bookmarks: Bookmarks }) {
  if (!bookmarks.change.error) return null;
  return (
    <p role='alert' className='text-destructive py-2 text-sm'>
      {requestMessage(bookmarks.change.error, 'Could not update saved items. Please try again.')}
    </p>
  );
}

export function DetailBookmark({ path, title }: { path: string; title: string }) {
  const bookmarks = useBookmarks();
  return (
    <div>
      <BookmarkButton bookmarks={bookmarks} path={path} title={title} />
      <BookmarkError bookmarks={bookmarks} />
    </div>
  );
}
