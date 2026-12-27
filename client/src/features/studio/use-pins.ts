'use client';

import { useEffect, useState } from 'react';
import { parsePins, type ToolId } from './catalog';

const key = 'tools:pinned';

export function usePins() {
  const [pins, setPins] = useState<ToolId[]>([]);
  const [temporary, warn] = useState(false);

  useEffect(() => {
    function read(event?: StorageEvent) {
      if (event?.key && event.key !== key) return;
      try {
        setPins(parsePins(localStorage.getItem(key)));
        warn(false);
      } catch {
        warn(true);
      }
    }
    read();
    window.addEventListener('storage', read);
    return () => window.removeEventListener('storage', read);
  }, []);

  function toggle(id: ToolId) {
    const next = pins.includes(id) ? pins.filter((x) => x !== id) : [...pins, id];
    setPins(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }

  return { pins, toggle, temporary };
}
