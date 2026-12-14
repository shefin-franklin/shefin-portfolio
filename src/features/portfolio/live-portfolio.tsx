'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function LivePortfolio({ revision }: { revision: number | null }) {
  const router = useRouter();
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function watch() {
      let delay = 3000;
      try {
        const response = await fetch(
          revision === null ? '/api/portfolio' : '/api/portfolio/updates?since=' + revision,
          {
            cache: 'no-store',
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(26000)])
          }
        );
        if (response.ok) {
          const update = await response.json();
          if (controller.signal.aborted) return;
          if (Number.isSafeInteger(update.revision) && update.revision !== revision) {
            router.refresh();
          } else {
            delay = 500;
          }
        }
      } catch {
        // Reconnect after a temporary network or proxy failure.
      }
      if (!controller.signal.aborted) timer = setTimeout(watch, delay);
    }
    void watch();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [revision, router]);
  return null;
}
