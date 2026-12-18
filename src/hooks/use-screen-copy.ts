import { fetchResponse } from '@/lib/http';
import { useEffect, useState } from 'react';
export function useCopy(key: string) {
  const [copy, setCopy] = useState<{ title?: string; description?: string }>({});
  useEffect(() => {
    const controller = new AbortController();
    const refresh = () =>
      void fetchResponse('/api/screens', { cache: 'no-store', signal: controller.signal })
        .then(async (response) => {
          if (response.ok) setCopy((await response.json())[key] ?? {});
        })
        .catch(() => {});
    refresh();
    const timer = key === 'maintenance' ? setInterval(refresh, 10000) : undefined;
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [key]);
  return copy;
}
