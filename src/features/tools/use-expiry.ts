import { useEffect, useEffectEvent } from 'react';

type Timed = { expires?: string | null; remaining?: number | null };

// Time passing doesn't produce a server event. Wake at the next expiry
// instead of re-rendering the editor every second, even for long-lived links.
export function useExpiry(
  items: Timed[] | string | null | undefined,
  onExpiry: (now: number) => void
) {
  const notify = useEffectEvent(onExpiry);
  useEffect(() => {
    if (!items) return;
    const times = (typeof items === 'string' ? [{ expires: items }] : items)
      .flatMap((item) => (item.expires && item.remaining !== 0 ? [Date.parse(item.expires)] : []))
      .filter(Number.isFinite)
      .toSorted((a, b) => a - b);
    if (!times.length) return;
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      const now = Date.now();
      if (times.length && times[0] <= now) {
        while (times.length && times[0] <= now) times.shift();
        notify(now);
      }
      if (times.length) timer = setTimeout(schedule, Math.min(times[0] - now + 1, 2147483647));
    }
    // Scheduling asynchronously also handles data that expired in transit.
    timer = setTimeout(schedule, Math.min(Math.max(0, times[0] - Date.now()), 2147483647));
    function resume() {
      if (!document.hidden) {
        clearTimeout(timer);
        schedule();
      }
    }
    document.addEventListener('visibilitychange', resume);
    return () => {
      document.removeEventListener('visibilitychange', resume);
      clearTimeout(timer);
    };
  }, [items]);
}
