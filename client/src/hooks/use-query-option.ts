'use client';

import { useSearchParams } from 'next/navigation';

/**
 * Keep small, shareable view options in the URL. Next integrates native history
 * with useSearchParams, so switching views does not reset an unsaved draft.
 */
export function useQueryOption(name: string) {
  const query = useSearchParams();
  function setOption(value: string | null, replace = false) {
    const url = new URL(window.location.href);
    if (value === null) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
    if (url.href === window.location.href) return;
    if (replace) window.history.replaceState(null, '', url);
    else window.history.pushState(null, '', url);
  }
  return [query.get(name), setOption] as const;
}
