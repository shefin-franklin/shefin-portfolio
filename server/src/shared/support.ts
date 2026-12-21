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
    'Local answers stay in your browser. If you choose Ask AI, the model server receives your question and a topic label. We never attach your conversation to an enquiry. Only the details you enter and submit in the contact form go to the inbox, where they are kept for up to 180 days.',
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

export const topics = Object.keys(guides) as Topic[];
export function isTopic(value: unknown): value is Topic {
  return typeof value === 'string' && Object.hasOwn(guides, value);
}

// Keep common credentials, addresses and private links away from model providers.
export function sensitiveQuestion(value: string) {
  if (value.length > 500) return true;
  return /https?:\/\/|www\.|\/qr\/open\/|@|\b(?:bearer\s+\S+|[a-z0-9_-]{32,}|\d{6,}|(?:api[ _-]?key|password|passcode|token|otp)\s*(?:[:=]\s*|is\s+)\S+)/i.test(
    value.normalize('NFKC')
  );
}
