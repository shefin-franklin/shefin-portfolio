import type { Logo } from '#shared/profile-art';
import { useEffect, useReducer } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { fetchResponse, readJson, responseError } from '@/lib/http';
export type Member = {
  id: string;
  name: string;
  photo?: string;
  logo?: Logo;
  bookmarks?: string[];
};
export async function session(signal?: AbortSignal) {
  const response = await fetchResponse('/api/auth/tool-session', { cache: 'no-store', signal });
  if (response.status === 401) return null;
  if (!response.ok) throw await responseError(response);
  const result = await readJson<Member | null>(response);
  if (result !== null && (!/^[a-f0-9]{64}$/.test(result?.id) || typeof result?.name !== 'string'))
    throw Error('Unable to verify account.');
  return result;
}

// Keep credentials in the existing HTTP-only cookie. Recheck on session events,
// on returning to a tab and before exporting advanced artwork.
export function useToolMember(tool: 'bio' | 'links' | 'qr' | 'header' | 'mirror') {
  const client = useQueryClient();
  const [revision, changed] = useReducer((value) => value + 1, 0);
  const {
    data: member,
    isError: failed,
    refetch
  } = useQuery({
    // On a tool page the editor owns the request and live connection.
    // The header observes the same cache without fetching a second session.
    enabled: tool !== 'mirror',
    queryKey: ['tool-session'],
    queryFn: ({ signal }) => session(signal),
    retry: false,
    gcTime: 0,
    staleTime: 0,
    networkMode: 'always',
    refetchInterval: tool === 'mirror' ? false : 60000
  });
  const refresh = async () => {
    const result = await refetch({ cancelRefetch: false });
    return result.isSuccess ? result.data : null;
  };
  useLiveUpdates(
    member && tool !== 'mirror'
      ? '/api/auth/me/updates' + (tool === 'header' ? '' : '?tool=' + tool)
      : null,
    (topics) => {
      if (topics.has('identity') || topics.has('bookmarks')) void refresh();
      if (member && topics.has(tool)) {
        if (tool === 'qr') changed();
        void client.invalidateQueries({
          queryKey: [
            tool === 'bio' ? 'bio' : tool === 'links' ? 'short-links' : 'qr-library',
            member.id
          ]
        });
      }
    },
    undefined,
    refresh
  );
  useEffect(() => {
    if (tool === 'mirror') return;
    const check = () => {
      void refetch({ cancelRefetch: false });
    };
    window.addEventListener('focus', check);
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) check();
    };
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', restore);
    };
  }, [refetch, tool]);
  return { member, failed, refresh, revision };
}
