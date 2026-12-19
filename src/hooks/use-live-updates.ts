'use client';
import { useEffect, useEffectEvent } from 'react';
import { fetchResponse, readJson, retryDeadline } from '@/lib/http';

type Snapshot = { cursor: string; tokens: Record<string, string>; recent?: string[] };

// One outstanding request per view. A cursor spans disconnects, tab suspension
// and backend restarts, so a write between two requests is not lost.
export function useLiveUpdates(
  endpoint: string | null,
  onChange: (topics: Set<string>) => void,
  applicationId?: string,
  onDenied?: () => void
) {
  const deliver = useEffectEvent(onChange);
  const denied = useEffectEvent(() => onDenied?.());
  useEffect(() => {
    if (!endpoint) return;
    let previous: Snapshot | undefined;
    let current: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const pending = new Set<string>();
    let batch: ReturnType<typeof setTimeout> | undefined;
    // Collapse bursts from related writes without postponing the first update.
    function enqueue(topics: string[]) {
      for (const topic of topics) pending.add(topic);
      batch ??= setTimeout(() => {
        batch = undefined;
        deliver(new Set(pending));
        pending.clear();
      }, 40);
    }
    let retryAt = 0;
    let delay = 500;
    let stopped = false;
    const watch = async () => {
      clearTimeout(timer);
      current?.abort();
      if (stopped || document.hidden || !navigator.onLine) return;
      const remaining = retryAt - Date.now();
      if (remaining > 0) {
        timer = setTimeout(watch, remaining);
        return;
      }
      const request = new AbortController();
      current = request;
      try {
        const separator = endpoint.includes('?') ? '&' : '?';
        const url = endpoint + (previous ? separator + 'since=' + previous.cursor : '');
        const response = await fetchResponse(
          url,
          {
            signal: request.signal,
            cache: 'no-store',
            headers: applicationId ? { 'X-Application-Id': applicationId } : undefined
          },
          26000
        );
        if (request.signal.aborted) return;
        if (response.status === 401 || response.status === 403) {
          stopped = true;
          denied();
          return;
        }
        retryAt = retryDeadline(response);
        if (!response.ok) throw Error();
        const result = await readJson<Snapshot | { heartbeat: true }>(response);
        if (request.signal.aborted) return;
        if (!('heartbeat' in result)) {
          if (!result.tokens || typeof result.cursor !== 'string') throw Error();
          if (previous) {
            const changed = Object.keys(result.tokens).filter(
              (key) => previous?.tokens[key] !== result.tokens[key]
            );
            if (changed.length) enqueue(changed);
          } else if (result.recent?.length) enqueue(result.recent);
          previous = result;
        }
        delay = 500;
        timer = setTimeout(watch, 0);
      } catch {
        if (request.signal.aborted || stopped) return;
        timer = setTimeout(watch, Math.max(delay, retryAt - Date.now()));
        delay = Math.min(delay * 2, 10000);
      }
    };
    void watch();
    document.addEventListener('visibilitychange', watch);
    window.addEventListener('online', watch);
    window.addEventListener('offline', watch);
    return () => {
      stopped = true;
      clearTimeout(batch);
      clearTimeout(timer);
      current?.abort();
      document.removeEventListener('visibilitychange', watch);
      window.removeEventListener('online', watch);
      window.removeEventListener('offline', watch);
    };
  }, [endpoint, applicationId]);
}
