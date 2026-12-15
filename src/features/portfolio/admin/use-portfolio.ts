'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { responseError } from '@/lib/api-client';
import { applicationHeaders } from '@/lib/applications';
import type { WorkingCopy } from '../../../../server/src/workflow';

type Save = (WorkingCopy & { supersede?: string }) | Pick<WorkingCopy, 'revision' | 'maintenance'>;
async function save(site: Save): Promise<WorkingCopy> {
  const toggle = !('blog' in site);
  const response = await fetch('/api/admin/portfolio' + (toggle ? '/maintenance' : ''), {
    method: toggle ? 'PATCH' : 'PUT',
    headers: { ...applicationHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...site,
      locked: undefined,
      pending: undefined,
      conflicts: undefined,
      direct: undefined
    })
  });
  if (response.status === 401) throw Error('Admin session required. Sign in again in another tab.');
  if (response.status === 413) throw Error('Content exceeds the 1 MB limit. Shorten your entries.');
  if (!response.ok)
    throw await responseError(response, 'Could not save. Check your changes before retrying.');
  const data = await response.json().catch(() => null);
  if (!Number.isSafeInteger(data?.revision))
    throw Error('Save could not be confirmed. Refresh before retrying.');
  return data;
}
export function usePortfolio(initial: WorkingCopy) {
  const [site, setSite] = useState(initial);
  const router = useRouter();
  const mutation = useMutation({
    mutationFn: save,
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
    function confirmNavigation(event: Event) {
      if (!window.confirm('Discard unsaved changes?')) event.preventDefault();
    }
    function guard(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (!link || link.target === '_blank' || event.ctrlKey || event.metaKey || event.shiftKey)
        return;
      confirmNavigation(event);
      if (event.defaultPrevented) event.stopPropagation();
    }
    window.addEventListener('beforeunload', warn);
    window.addEventListener('dashboard:navigate', confirmNavigation);
    document.addEventListener('click', guard, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('dashboard:navigate', confirmNavigation);
      document.removeEventListener('click', guard, true);
    };
  }, [dirty]);
}
