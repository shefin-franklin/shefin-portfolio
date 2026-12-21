import type { Topic } from '#shared/support';
export { guide, type Topic } from '#shared/support';
const groups = {
  qr: ['qr', 'scan', 'limits', 'logo', 'codes', 'protect', 'text'],
  api: ['api', 'keys', 'invalid', 'authorization', 'quota'],
  links: ['links', 'slug', 'duration', 'manage', 'redirect'],
  account: ['account', 'password', 'signup', 'social', 'factor', 'profile', 'deletion'],
  projects: ['projects', 'blog']
} satisfies Record<string, Topic[]>;
const start = ['qr', 'links', 'account', 'api'] as const;

export function shortcutsFor(path: string) {
  const current = initialTopic(path);
  return start.toSorted((a, b) => Number(b === current) - Number(a === current));
}

export function suggestions(topic: Topic): Topic[] {
  if (topic === 'contact') return [];
  if (topic === 'qr') return [...groups.qr.slice(1), 'api'];
  const group = Object.values(groups).find((items: Topic[]) => items.includes(topic));
  return group ? group.filter((item) => item !== topic) : [...start];
}

export function initialTopic(path: string): Topic {
  if (path === '/qr/api') return 'api';
  if (path === '/qr') return 'qr';
  if (path === '/url-shortener') return 'links';
  if (path.startsWith('/auth/')) return 'account';
  return 'hello';
}

// Resolve explicit requests before applying context to short follow-up questions.
export function matchQuestion(input: string, previous: Topic = 'hello'): Topic {
  const q = input
    .toLowerCase()
    .normalize('NFKC')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const qr = /\b(qr|qrcodes?|scans?|scanning|scanner)\b/.test(q);
  const link = /\b(short ?links?|short ?urls?|shorten\w*|slug|tinyurl)\b/.test(q);
  const qrContext = qr || (!link && groups.qr.some((item) => item === previous));
  const apiContext = groups.api.some((item) => item === previous);
  const limit = /\b(limit\w*|expir\w*|clicks?|how long|time limit)\b/.test(q);
  if (
    /\b(human|person|agent|contact(?! card| qr)|support team|email support|talk to|reach out|report|bug|collaborat\w*|hire)\b/.test(
      q
    )
  )
    return 'contact';
  if (/\b(privacy|personal data|tracking|stored data)\b/.test(q)) return 'privacy';
  if (/\b(invalid text|invalidtext|invalid qr text)\b/.test(q)) return 'invalid';
  if (/\b(rate limit\w*|quota|429|too many requests)\b/.test(q)) return 'quota';
  if (/\b(401|403|unauthorized|forbidden|invalid api key)\b/.test(q)) return 'authorization';
  if (/\b(api keys?|bearer)\b/.test(q) || (apiContext && /\bkeys?\b/.test(q))) return 'keys';
  if (limit && (/\bapi\b/.test(q) || (apiContext && !qr && !link && /\blimits?\b/.test(q))))
    return 'quota';
  if (/\b(api|openapi|endpoint\w*|rest api)\b/.test(q)) return 'api';
  if (/\b(2fa|mfa|two factor|authenticator|recovery codes?)\b/.test(q)) return 'factor';
  if (/\b(delete|close|remove|deactivate)\b.*\baccount\b/.test(q)) return 'deletion';
  if (/\b(newsletter|unsubscribe|profile|subscription)\b/.test(q)) return 'profile';
  if (/\b(sign ?up|register\w*|registration|verification|create (an? )?account)\b/.test(q))
    return 'signup';
  if (
    /\b(google|github|oauth)\b/.test(q) &&
    /\b(log ?in|sign ?in|connect|login|account|oauth)\b/.test(q)
  )
    return 'social';
  if (/\b(protect\w*|secure)\b/.test(q) && qrContext && !limit) return 'protect';
  if (/\b(password|passcode)\b/.test(q))
    return qr ||
      (!/\b(account|forgot|reset|login|sign in)\b/.test(q) &&
        groups.qr.some((item) => item === previous))
      ? 'protect'
      : 'password';
  if (/\b(log ?in|sign ?in|account|log ?out|devices?)\b/.test(q)) return 'account';
  if (/\b(logo|brand\w*)\b/.test(q)) return 'logo';
  if (
    /\b(multi ?(links?|urls?)|multiple (links?|urls?)|plain text)\b/.test(q) ||
    (qrContext && /\btext\b/.test(q))
  )
    return 'text';
  if (/\b(slug|alias|custom (link|url|name))\b/.test(q)) return 'slug';
  if (/\b(redirect\w*|countdown|preview|whatsapp)\b/.test(q)) return 'redirect';
  const managing =
    /\b(edit|change|remove|delete|pause|resume|revoke|manage|my codes|my links|library|saved)\b/.test(
      q
    );

  if (
    !qr &&
    (link ||
      /\b(links?|urls?)\b/.test(q) ||
      (groups.links.some((item) => item === previous) && (managing || limit)))
  ) {
    if (/\bcustom\b/.test(q)) return 'slug';
    if (limit) return 'duration';
    return managing ? 'manage' : 'links';
  }
  if (limit && qrContext) return 'limits';
  if (managing && (qrContext || /\bcodes?\b/.test(q))) return 'codes';
  if (
    /\b(scan\w*|blurry|unreadable|wont work|doesnt work|not working|cant read)\b/.test(q) &&
    qrContext
  )
    return 'scan';
  if (qr || /\b(png|svg|barcode|wifi|vcard)\b/.test(q)) return 'qr';
  if (/\b(blog|posts?|articles?|writing)\b/.test(q)) return 'blog';
  if (/\b(projects?|portfolio|shefin|education)\b/.test(q)) return 'projects';
  if (/^(hello|hi|hey|help|support|start over|thanks|thank you)( there)?$/.test(q)) return 'hello';
  return 'unknown';
}
