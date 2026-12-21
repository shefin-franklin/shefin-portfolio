import { fetchResponse } from '@/lib/http';
import { useEffect, useState, useRef } from 'react';
import { useLiveUpdates } from './use-live-updates';
export function useCopy(key: string) {
  const [copy, setCopy] = useState<{ title?: string; description?: string }>({});
  const refresh = useRef<() => void>(() => {});
  useLiveUpdates('/api/screens/updates', () => refresh.current());
  useEffect(() => {
    let controller: AbortController | undefined;
    function read() {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      void fetchResponse('/api/screens', { cache: 'no-store', signal: request.signal })
        .then(async (response) => {
          if (!response.ok) return;
          const data = await response.json();
          if (!request.signal.aborted) setCopy(data[key] ?? {});
        })
        .catch(() => {
          /* Keep the default message during an outage. */
        });
    }
    refresh.current = read;
    read();
    const timer = setInterval(() => {
      if (!document.hidden) read();
    }, 60000);
    return () => {
      controller?.abort();
      clearInterval(timer);
    };
  }, [key]);
  return copy;
}
