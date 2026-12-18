'use client';
import { fetchResponse } from '@/lib/http';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/** Count a visit once per visible route, even if maintenance starts and ends. */
export function Visit({ enabled }: { enabled: boolean }) {
  const path = usePathname();
  const last = useRef('');
  useEffect(() => {
    if (
      !enabled ||
      path === last.current ||
      navigator.doNotTrack === '1' ||
      ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl)
    )
      return;
    last.current = path;
    try {
      const key = 'viewed:' + path;
      const first = !sessionStorage.getItem(key);
      sessionStorage.setItem(key, '1');
      void fetchResponse('/api/visit', {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, first })
      }).catch(() => {});
    } catch {
      /* Skip measurement when storage is disabled. */
    }
  }, [path, enabled]);
  return null;
}
