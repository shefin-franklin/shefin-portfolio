import type { Entry } from './entries.ts';
import { shortPath } from './short-links.ts';

export const shortenerProject = {
  slug: 'url-shortener',
  app: shortPath,
  demo: 'https://www.shefin.dev' + shortPath,
  image: '/url-shortener.png',
  title: 'URL shortener',
  summary:
    'Turn a long web address into a shareable link with a custom slug. Preview its destination, set limits and see how often it opens.'
};
export function isShortener(item: Pick<Entry, 'slug' | 'demo'>) {
  return (
    item.slug === shortenerProject.slug || item.demo?.replace(/\/$/, '') === shortenerProject.demo
  );
}
export const shortenerEntry: Entry = {
  title: shortenerProject.title,
  slug: shortenerProject.slug,
  summary: shortenerProject.summary,
  url: 'https://github.com/shefin-franklin/shefin-portfolio/tree/main/client/src/features/shortener',
  demo: shortenerProject.demo,
  tags: 'Next.js, TypeScript, Express, MongoDB',
  cover: 'links',
  published: true,
  content: [
    'Sharing a long address is easy in a message and awkward on a slide. I built this tool to turn a public HTTPS address into a link that someone can type, copy or scan.',
    'Paste a destination to create a random link that lasts seven days. Every link includes /url-shortener/ so readers can recognise it. Append /preview to see the destination without registering a click.',
    'Sign in to choose a name such as workshop-notes. You can set an expiry time, limit the number of redirects and download a QR code for the same link. If the notes move, edit the destination without reprinting the QR code.',
    'My links shows click counts and lets you pause, resume or remove a link. The counter measures redirects, including repeat visits. The app does not store a visitor list.',
    'The Express API checks limits and records a click in one MongoDB operation. This keeps two simultaneous requests from using the same final click. Removed names stay reserved so a new link cannot take over a printed address.'
  ].join('\n\n')
};
