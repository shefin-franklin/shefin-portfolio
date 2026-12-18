import { useSyncExternalStore } from 'react';

function listen(callback: () => void) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

/** Only the scanning browser receives a fragment, including on older printed codes. */
export function useFragment() {
  return useSyncExternalStore(
    listen,
    () => window.location.hash,
    () => null
  );
}
