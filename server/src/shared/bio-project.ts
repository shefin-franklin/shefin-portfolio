import type { Entry } from './entries.ts';

export const bioProject = {
  slug: 'link-in-bio',
  app: '/link-in-bio',
  demo: 'https://www.shefin.dev/link-in-bio',
  image: '/share/bio/builder',
  title: 'Link in bio',
  summary: 'Build a personal link page, schedule links and share a single address or QR code.'
};
export function isBioProject(item: Pick<Entry, 'slug' | 'demo'>) {
  return item.slug === bioProject.slug || item.demo?.replace(/\/$/, '') === bioProject.demo;
}
export const bioEntry: Entry = {
  title: bioProject.title,
  slug: bioProject.slug,
  summary: bioProject.summary,
  demo: bioProject.demo,
  url: 'https://github.com/shefin-franklin/shefin-portfolio/tree/main/client/src/features/bio',
  tags: 'Next.js, TypeScript, Express, MongoDB',
  cover: 'links',
  published: true,
  content: [
    'A printed QR code is hard to replace. A link page lets me change where readers go while keeping the address on the poster.',
    'Choose a username, add a public name and arrange your links. You can preview a different colour palette or schedule a link to appear when an event begins. Your draft stays separate until you publish it.',
    'The server decides which links are visible. A scheduled URL stays out of the public page source until its start time. Visitors can report a page, and its creator can take it offline without losing the draft.',
    'The editor shows total page views and clicks for each link. Repeat visits count, and the page does not build a list of visitors.'
  ].join('\n\n')
};
