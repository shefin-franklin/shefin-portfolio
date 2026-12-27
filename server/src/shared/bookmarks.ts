// A reference never contains a title, article text, credentials or query parameters.
const entryPath = /^\/(?:blog|projects)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const bookmarkLimit = 250;

export function isEntryPath(path: string) {
  return path.length <= 110 && entryPath.test(path) && path.split('/')[2].length <= 100;
}

// All sign-in methods share this allowlist, including the OAuth confirmation step.
export function signInReturn(value: unknown): string {
  if (typeof value !== 'string') return '';
  if (/^\/tools\/eventforge(?:\/[a-f0-9-]{36}(?:\/scan)?)?$/.test(value)) return value;
  return [
    '/auth/account',
    '/link-in-bio',
    '/qr',
    '/tools/certificates',
    '/tools/formforge',
    '/tools/resume',
    '/url-shortener',
    '/blog?saved=1',
    '/projects?saved=1'
  ].includes(value) || isEntryPath(value)
    ? value
    : '';
}
