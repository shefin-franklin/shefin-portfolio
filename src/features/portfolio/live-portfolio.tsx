'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// The server holds each request until a commit. Reconnect immediately, using the
// rendered revision so even a save between requests triggers a refresh.
export function LivePortfolio({
  revision,
  missing = false
}: {
  revision: number | null;
  missing?: boolean;
}) {
  const router = useRouter();
  useEffect(() => {
    let active = true;
    let observed = revision;
    const [, section, slug] = window.location.pathname.split('/');
    const probe =
      missing && (section === 'blog' || section === 'projects') && slug
        ? '/api/portfolio?' + new URLSearchParams({ view: section, slug })
        : '/api/portfolio?view=home';
    let current: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let backoff = 500;
    async function watch() {
      clearTimeout(timer);
      if (!active || document.hidden || !navigator.onLine) return;
      current?.abort();
      const request = new AbortController();
      current = request;
      try {
        const response = await fetch(
          observed === null ? probe : '/api/portfolio/updates?since=' + observed,
          {
            cache: 'no-store',
            signal: AbortSignal.any([request.signal, AbortSignal.timeout(26000)])
          }
        );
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
          // Next retains a not-found boundary on a soft refresh of the same URL.
          if (missing) {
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
        timer = setTimeout(watch, backoff);
        backoff = Math.min(backoff * 2, 10000);
      }
    }
    function resume() {
      if (document.hidden || !navigator.onLine) {
        clearTimeout(timer);
        current?.abort();
      } else void watch();
    }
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
  }, [revision, router, missing]);
  return null;
}
