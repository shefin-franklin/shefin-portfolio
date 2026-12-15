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
    let current: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let backoff = 500;
    async function watch() {
      clearTimeout(timer);
      current?.abort();
      const request = new AbortController();
      current = request;
      try {
        const response = await fetch(
          revision === null ? '/api/portfolio' : '/api/portfolio/updates?since=' + revision,
          {
            cache: 'no-store',
            signal: AbortSignal.any([request.signal, AbortSignal.timeout(26000)])
          }
        );
        if (!response.ok && response.status !== 503) throw Error();
        const update = await response.json();
        if (!Number.isSafeInteger(update.revision)) throw Error();
        if (request.signal.aborted) return;
        backoff = 500;
        if (revision !== update.revision) {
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
      if (!document.hidden) void watch();
    }
    void watch();
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', resume);
    window.addEventListener('pageshow', resume);
    return () => {
      active = false;
      current?.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('online', resume);
      window.removeEventListener('pageshow', resume);
    };
  }, [revision, router, missing]);
  return null;
}
