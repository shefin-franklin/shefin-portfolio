'use client';
import { fetchResponse } from '@/lib/http';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { responseError } from '@/lib/api-client';
import { applicationHeaders } from '@/lib/applications';
import type { WorkingCopy } from '#shared/workflow';

type Save =
  | (WorkingCopy & { supersede?: string })
  | Pick<WorkingCopy, 'revision' | 'maintenance'>
  | Pick<WorkingCopy, 'revision' | 'support'>
  | Pick<WorkingCopy, 'revision' | 'christmas'>;
class RevisionConflict extends Error {}
async function save(site: Save): Promise<WorkingCopy> {
  const path =
    'blog' in site
      ? ''
      : 'maintenance' in site
        ? '/maintenance'
        : 'support' in site
          ? '/support'
          : '/christmas';
  const response = await fetchResponse('/api/admin/portfolio' + path, {
    method: path ? 'PATCH' : 'PUT',
    headers: { ...applicationHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...site,
      conflicts: undefined
    })
  });
  if (response.status === 401) throw Error('Admin session required. Sign in again in another tab.');
  if (response.status === 413) throw Error('Content exceeds the 1 MB limit. Shorten your entries.');
  if (response.status === 409) throw new RevisionConflict((await responseError(response)).message);
  if (!response.ok)
    throw await responseError(response, 'Could not save. Check your changes before retrying.');
  const data = await response.json().catch(() => null);
  if (
    !Number.isSafeInteger(data?.revision) ||
    !Array.isArray(data.blog) ||
    !Array.isArray(data.projects) ||
    typeof data.maintenance !== 'boolean'
  )
    throw Error('Save could not be confirmed. Refresh before retrying.');
  return data;
}
export function usePortfolio(initial: WorkingCopy) {
  const [site, setSite] = useState(initial);
  const router = useRouter();
  const mutation = useMutation({
    mutationFn: save,
    onError: (error) => {
      if (error instanceof RevisionConflict) router.refresh();
    },
    onSuccess: (result) => {
      setSite(result);
      router.refresh();
    }
  });
  return { site, mutation, setSite };
}

export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    function signedOut() {
      window.removeEventListener('beforeunload', warn);
    }
    function confirmNavigation(event: Event) {
      if (!window.confirm('Discard unsaved changes?')) event.preventDefault();
    }
    function guard(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (
        !link ||
        !link.hasAttribute('href') ||
        link.getAttribute('href')?.startsWith('#') ||
        link.target === '_blank' ||
        link.hasAttribute('download') ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      confirmNavigation(event);
      if (event.defaultPrevented) event.stopPropagation();
    }
    window.addEventListener('beforeunload', warn);
    window.addEventListener('dashboard:navigate', confirmNavigation);
    window.addEventListener('dashboard:signed-out', signedOut);
    document.addEventListener('click', guard, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('dashboard:navigate', confirmNavigation);
      window.removeEventListener('dashboard:signed-out', signedOut);
      document.removeEventListener('click', guard, true);
    };
  }, [dirty]);
}
