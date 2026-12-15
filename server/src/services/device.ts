// Browser hints are display-only. Never use them to identify or authorize a session.
export function deviceLabel(agent = '') {
  // Browsers based on Chromium generally include both Chrome and Safari tokens.
  const browser = [
    [/Edg(?:e|A|iOS)?\//i, 'Edge'],
    [/OPR\/|Opera\//i, 'Opera'],
    [/SamsungBrowser\//i, 'Samsung Internet'],
    [/Firefox\/|FxiOS\//i, 'Firefox'],
    [/Chrome\/|CriOS\//i, 'Chrome'],
    [/Safari\//i, 'Safari']
  ] as const;
  const systems = [
    [/iPad/i, 'iPad'],
    [/iPhone|iPod/i, 'iPhone'],
    [/Android/i, 'Android'],
    [/Windows/i, 'Windows'],
    [/CrOS/i, 'ChromeOS'],
    [/Macintosh|Mac OS X/i, 'macOS'],
    [/Linux/i, 'Linux']
  ] as const;
  const name = browser.find(([pattern]) => pattern.test(agent))?.[1];
  const system = systems.find(([pattern]) => pattern.test(agent))?.[1];
  return system ? (name ?? 'Browser') + ' on ' + system : name;
}
