import { shortPath } from '../../../server/src/shared/short-links.ts';

// Match preview fetchers, not normal mobile browsers navigating from a chat.
export function previewAgent(agent: string) {
  return /^(?:WhatsApp|facebookexternalhit|Facebot|meta-externalagent|meta-externalfetcher|Twitterbot|LinkedInBot|Slackbot|Discordbot|TelegramBot|SkypeUriPreview)\b/i.test(
    agent
  );
}

export function card(origin: string, slug: string, destination: string, version: number) {
  const hostname = new URL(destination).hostname;
  return {
    title: 'Open ' + hostname,
    description: 'Shared via ' + new URL(origin).hostname + ' · ' + slug,
    url: origin + shortPath + '/' + slug,
    image: origin + '/share/link/' + slug + '?v=' + version
  };
}

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
export function previewHtml(info: ReturnType<typeof card>) {
  const fields = {
    'og:type': 'website',
    'og:title': info.title,
    'og:description': info.description,
    'og:url': info.url,
    'og:image': info.image,
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:type': 'image/png',
    'og:image:alt': info.title
  };
  const meta = Object.entries(fields)
    .map(([key, value]) => '<meta property="' + key + '" content="' + escapeHtml(value) + '">')
    .join('');
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>' +
    escapeHtml(info.title) +
    '</title>' +
    meta +
    '<meta name="twitter:card" content="summary_large_image"><meta name="robots" content="noindex,nofollow"></head><body><a href="' +
    escapeHtml(info.url) +
    '/preview">Review destination</a></body></html>'
  );
}
