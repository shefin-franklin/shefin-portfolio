import type { Issued } from './requests';

// The editor, library and live feed can read the same code concurrently.
// A stale read cannot undo a pause/resume, restore a scan or revive an expired code.
export function mergeStatus(list: Issued[], code: Issued, snapshot?: Issued) {
  const current = list.find((item) => item.id === code.id);
  if (!current || current.remaining === 0) return list;
  const paused = snapshot && current.paused !== snapshot.paused ? current.paused : code.paused;
  const remaining =
    current.remaining === null
      ? code.remaining
      : Math.min(current.remaining, code.remaining ?? current.remaining);
  if (current.remaining === remaining && current.paused === paused) return list;
  return list.map((item) => (item === current ? { ...current, paused, remaining } : item));
}
