'use client';

import { useEffect } from 'react';
import type { PublicPage, PublicView } from '#shared/public-page';
import { retryDeadline } from '@/lib/http';
import { isEntryPath } from '#shared/bookmarks';
import { useRouter } from 'next/navigation';

// Check the route before replacing visible content. During a rolling deployment
// older APIs still return a bare revision, which falls back to a server refresh.
function matchesPage(page: PublicPage, view: PublicView, slug?: string) {
  switch (page.kind) {
    case 'maintenance':
      return true;
    case 'missing':
      return !!slug;
    case 'home':
      return view === 'home' && Array.isArray(page.blog) && Array.isArray(page.projects);
    case 'list':
      return page.section === view && !slug && Array.isArray(page.items);
    case 'detail':
      return page.section === view && !!slug && page.item?.slug === slug;
    default:
      return false;
  }
}

/** Hold a single request until a commit, then reconnect from the rendered revision.
 * Only public pages opt into snapshots. Editors still reconcile private server state.
 */
export function LivePortfolio({
  revision,
  missing = false,
  view,
  entry,
  onPage
}: {
  revision: number | null;
  missing?: boolean;
  view?: PublicView;
  entry?: string;
  onPage?: (page: PublicPage) => void;
}) {
  const router = useRouter();
  useEffect(() => {
    // Invalid addresses cannot be published. Don't probe them or subscribe
    // to unrelated updates while the 404 is visible.
    if (missing && !isEntryPath(window.location.pathname)) return;
    let active = true;
    let observed = revision;
    const scope = view ? '&' + new URLSearchParams({ view, ...(entry && { slug: entry }) }) : '';
    const [, section, slug] = window.location.pathname.split('/');
    const probe =
      missing && (section === 'blog' || section === 'projects') && slug
        ? '/api/portfolio?' + new URLSearchParams({ view: section, slug })
        : '/api/portfolio?view=home&format=page';
    let current: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let retryAt = 0;
    let backoff = 500;
    // A revision probe also closes gaps caused by background tabs or network loss.
    async function watch() {
      clearTimeout(timer);
      if (!active || document.hidden || !navigator.onLine) return;
      current?.abort();
      const remaining = retryAt - Date.now();
      if (remaining > 0) {
        timer = setTimeout(watch, remaining);
        return;
      }
      const request = new AbortController();
      current = request;
      try {
        const response = await fetch(
          observed === null ? probe : '/api/portfolio/updates?since=' + observed + scope,
          {
            cache: 'no-store',
            signal: AbortSignal.any([request.signal, AbortSignal.timeout(26000)])
          }
        );
        if (request.signal.aborted) return;
        retryAt = retryDeadline(response);
        if (!response.ok && !(observed === null && response.status === 503)) throw Error();
        const update = await response.json();
        if (
          !Number.isSafeInteger(update?.revision) ||
          (observed === null &&
            (response.ok
              ? !Array.isArray(update.blog) || !Array.isArray(update.projects)
              : update.maintenance !== true))
        )
          throw Error();
        if (request.signal.aborted) return;
        retryAt = 0;
        backoff = 500;
        // A missing route may be restored between server rendering and hydration.
        // Begin long polling only once we've checked the slug is still absent.
        if (
          missing &&
          observed === null &&
          response.ok &&
          !update[section]?.some((entry: { slug: string }) => entry.slug === slug)
        )
          observed = update.revision;
        if (observed !== update.revision) {
          if (
            view &&
            onPage &&
            update.page?.revision === update.revision &&
            matchesPage(update.page, view, entry)
          ) {
            // Updating React state starts the next request with the new revision.
            onPage(update.page);
            return;
          }
          // Next retains a not-found boundary on a soft refresh of the same URL.
          if (missing) {
            if (observed !== null) {
              // An unrelated save must not reload an absent entry.
              observed = null;
              void watch();
              return;
            }
            window.location.reload();
            return;
          }
          router.refresh();
          // A successful render starts a new watcher. Retry if the render stalled.
          timer = setTimeout(watch, 2000);
        } else {
          timer = setTimeout(watch, 0);
        }
      } catch {
        if (!active || request.signal.aborted) return;
        timer = setTimeout(watch, Math.max(backoff, retryAt - Date.now()));
        backoff = Math.min(backoff * 2, 10000);
      }
    }
    // Cancel hidden-tab requests and catch up from the last displayed revision.
    function resume() {
      if (document.hidden || !navigator.onLine) {
        clearTimeout(timer);
        current?.abort();
      } else void watch();
    }
    // Back/forward cache restores can happen without a fresh React mount.
    function restored(event: PageTransitionEvent) {
      if (event.persisted) resume();
    }
    void watch();
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', resume);
    window.addEventListener('offline', resume);
    window.addEventListener('pageshow', restored);
    return () => {
      active = false;
      current?.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('online', resume);
      window.removeEventListener('offline', resume);
      window.removeEventListener('pageshow', restored);
    };
  }, [revision, router, missing, view, entry, onPage]);
  return null;
}
