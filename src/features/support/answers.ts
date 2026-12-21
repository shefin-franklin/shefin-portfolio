// Answers and links are curated locally. Only published site routes belong here.
// Never turn a visitor's input into a URL, HTML, or a request to another service.
const guides = {
  qr: [
    'QR codes',
    'Select a content type, enter your details and wait for “Scan verified”. Choose Download PNG. Sign in for online codes, custom logos and SVG files.',
    'Open QR generator',
    '/qr'
  ],
  scan: [
    'My QR won’t scan',
    'Try a dark foreground on white, square corners and a margin of at least four modules. Remove the logo and wait for “Scan verified”. Test the downloaded image at its final size.',
    'Check my design',
    '/qr'
  ],
  limits: [
    'Scan limits and expiry',
    'Sign in, open Security & limits and set a scan limit or expiry time. Choose Create secure QR code. Only successful opens use scans. An expired code needs a replacement from its creator.',
    'Open QR generator',
    '/qr'
  ],
  protect: [
    'Protect a QR code',
    'Sign in and enable Password protection under Security & limits. Choose at least 12 characters and share the password separately. Lost QR passwords cannot be recovered. The creator can revoke and replace the code.',
    'Open QR generator',
    '/qr'
  ],
  codes: [
    'Manage my codes',
    'Open My codes to check usage, pause, resume or revoke an online code. Keep your original image safe. The library cannot recover its scan link. Direct codes work offline and cannot be revoked.',
    'My codes',
    '/qr?library=1'
  ],
  logo: [
    'Add a logo',
    'Sign in, open Customise → Centre logo and upload a PNG, JPEG or WebP up to 5 MB. Keep the logo small and check that the final design scans.',
    'Customise a QR code',
    '/qr'
  ],
  text: [
    'Text or multiple links',
    'For a copyable message page, sign in, choose Text and leave Plain text · offline unchecked. For a list of websites, choose Multi-link and enter 2 to 10 HTTPS links. Create a secure QR code to finish.',
    'Open QR generator',
    '/qr'
  ],
  api: [
    'QR API',
    'For public text, request /api/qr?text=Hello to get a 512 px PNG without a key. Use the authenticated POST endpoints for custom designs and managed codes. Keep secrets out of URLs.',
    'Read the API guide',
    '/qr/api'
  ],
  invalid: [
    'Fix INVALID_TEXT',
    'Send one non-empty value, up to 512 UTF-8 bytes. Try /api/qr?text=Hello%20world. Encode the value with encodeURIComponent so +, & and # stay in the message.',
    'See request examples',
    '/qr/api'
  ],
  authorization: [
    'API access errors',
    'For 401, check that your server sends a valid, unexpired key in the Authorization header as Bearer followed by a space and the key. For 403, check the key permissions and send requests from your server. Never paste a key into chat.',
    'Check API authentication',
    '/qr/api'
  ],
  keys: [
    'Manage API keys',
    'In My account → Security → QR API keys, choose Create API key. Verify your email and set a password first. Images only covers direct files. Manage codes also grants access to your whole QR library. Copy the key once and store it on your server.',
    'Open Security',
    '/auth/account?panel=security'
  ],
  quota: [
    'Rate limits',
    'For HTTP 429, wait for the Retry-After interval before trying again. Public QR images allow 30 requests per minute per IP. Signed-in API keys share an account quota of 120 requests per minute, including 30 direct images and 20 online creations.',
    'Check API limits',
    '/qr/api'
  ],
  links: [
    'Short links',
    'Paste a public HTTPS address into the URL shortener and create a link. Guests get a random name for seven days. Sign in for custom names, click limits and a saved library.',
    'Open URL shortener',
    '/url-shortener'
  ],
  duration: [
    'Short link expiry',
    'Guest links expire in seven days. Signed-in links have no expiry by default. Set a duration, end date or click limit when you create the link or edit it in My links. Ask the creator for a replacement if a link has expired.',
    'Open URL shortener',
    '/url-shortener'
  ],
  slug: [
    'Choose a custom link',
    'Sign in and enter a unique name with 3 to 48 letters, digits or single hyphens between words. Names use lowercase letters. A deleted name stays reserved.',
    'Create a short link',
    '/url-shortener'
  ],
  manage: [
    'Edit or pause a link',
    'Open My links while signed in to edit the destination, change limits, pause, resume or delete a link. Keep the same short address when editing. For a guest link, use the original creation screen to remove it.',
    'My links',
    '/url-shortener?library=1'
  ],
  redirect: [
    'Redirects and previews',
    'Links redirect immediately by default. Signed-in creators can choose a five-second countdown or require confirmation. Append /preview to a short link to inspect the destination without using a click.',
    'Open URL shortener',
    '/url-shortener'
  ],
  account: [
    'Account and sign-in',
    'Sign in with your email, Google or GitHub. Open your avatar to update your profile, review signed-in devices or manage security settings. Use the same sign-in method you chose when you registered.',
    'Sign in',
    '/auth/sign-in'
  ],
  social: [
    'Google or GitHub sign-in',
    'Choose your original sign-in method. To connect another provider, use the same email and confirm your password and any second factor. If you registered through a provider, set a password in My account → Security first.',
    'Go to sign-in',
    '/auth/sign-in'
  ],
  signup: [
    'Create an account',
    'Choose Sign up and follow the verification steps. If an email code is missing, check the address and your spam folder. Sign-up codes expire after 10 minutes. Use only the newest code.',
    'Sign up',
    '/auth/sign-up'
  ],
  password: [
    'Reset my password',
    'Enter your account email on the reset page and check your inbox and spam folder. The link expires after 15 minutes. Use the newest email and keep its link private. Changing your password invalidates QR API keys.',
    'Reset password',
    '/auth/forgot'
  ],
  factor: [
    'Two-factor authentication',
    'In My account → Security, set up an authenticator and save your recovery codes privately. If you lose your phone, enter an unused recovery code at sign-in. Support will never ask you for a code.',
    'Open Security',
    '/auth/account?panel=security'
  ],
  deletion: [
    'Delete my account',
    'Open My account → Security → Delete account and review the confirmation. Deletion is permanent and removes your saved short links and online QR codes. Direct QR images keep working.',
    'Review deletion options',
    '/auth/account?panel=security'
  ],
  profile: [
    'Profile and newsletter',
    'Select your avatar and open Profile in My account. Update your details or change the email subscription checkbox, then save your changes.',
    'My account',
    '/auth/account'
  ],
  privacy: [
    'Privacy',
    'Chat replies are generated in your browser. The chat transcript is not sent with a support enquiry. Only the details you enter and submit in the contact form go to the inbox, where they are kept for up to 180 days.',
    'Read privacy policy',
    '/privacy-policy'
  ],
  projects: [
    'Portfolio and projects',
    'Browse projects for demos and technical details, or open Blog for development notes. For a collaboration or project enquiry, choose Message support below.',
    'Browse projects',
    '/projects'
  ],
  blog: [
    'Blog',
    'The blog contains development notes and tutorials. Use the search and topic filters to find a post.',
    'Browse posts',
    '/blog'
  ],
  contact: [
    'Contact support',
    'Choose Message support below to send a question to the team. Include the steps you tried and any error code. Leave out passwords, keys and private links. Replies go to your email.'
  ],
  hello: [
    'Help topics',
    'I can help with QR codes, short links, accounts and this portfolio. Choose a topic or type a question.'
  ],
  unknown: [
    'More help',
    'I’m not sure which issue you mean. Try a topic below or choose Message support to ask the team.'
  ]
} as const;

export type Topic = keyof typeof guides;
export function guide(topic: Topic) {
  const [title, answer, label, href] = guides[topic];
  return { title, answer, label, href };
}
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
