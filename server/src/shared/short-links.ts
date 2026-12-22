// Shared by the editor, API and redirect handler. No destination is fetched
// by the server, even when displaying a preview.
export const shortPath = '/url-shortener';
export const shortSlug = /^(?=.{3,48}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const slugHint = 'Use 3–48 letters, numbers or single hyphens between words.';
export function normalizeDestination(input: string, origin?: string) {
  const value = input.trim();
  if (
    !value ||
    /^(?:https:\/\/)?(?:\/|[^/?#]*@)/i.test(value) ||
    /[\s\\\p{Cc}\p{Cf}]/u.test(value) ||
    /^(?!https:\/\/)[a-z][\w+.-]*:|^\//i.test(value)
  )
    return null;
  try {
    const url = new URL(/^https:\/\//i.test(value) ? value : 'https://' + value);
    const host = url.hostname;
    if (
      url.protocol !== 'https:' ||
      url.port ||
      url.username ||
      url.password ||
      url.href.length > 4096 ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/i.test(host) ||
      /\.(?:localhost|local|internal|test|invalid|lan|home|onion)$/i.test(host)
    )
      return null;
    // Do not shorten our own redirects or expose a private scan URL as a public destination.
    if (['www.shefin.dev', 'shefin.dev', origin && new URL(origin).hostname].includes(host)) {
      const path = decodeURIComponent(url.pathname).replace(/\/+/g, '/').toLowerCase();
      if (/^\/(?:url-shortener|qr\/(?:open|links|text)|auth|admin|api)(?:\/|$)/.test(path))
        return null;
    }
    return url.href;
  } catch {
    return null;
  }
}
export const redirectModes = ['instant', 'countdown', 'confirm'] as const;
export type RedirectMode = (typeof redirectModes)[number];
export type ShortLink = {
  redirect?: RedirectMode;
  slug: string;
  label?: string;
  destination: string;
  created: string;
  expires: string | null;
  clicks: number;
  limit: number | null;
  paused: boolean;
  version: number;
};
export function linkState(link: ShortLink, now = Date.now()) {
  if (link.expires && Date.parse(link.expires) <= now) return 'Expired';
  if (link.limit !== null && link.clicks >= link.limit) return 'Limit reached';
  return link.paused ? 'Paused' : 'Active';
}
