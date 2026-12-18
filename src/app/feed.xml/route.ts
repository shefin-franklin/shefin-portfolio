import { archiveHead } from '../../../server/src/shared/page-head';
import { discoveryResponse, xml } from '@/features/portfolio/discovery';

export const dynamic = 'force-dynamic';

/** Keep the author's publishing order and use stable canonical links as RSS identifiers. */
export function GET() {
  return discoveryResponse('application/rss+xml', (origin, { name, posts, pages }) => {
    const head = archiveHead(name, 'blog', posts[0]);
    const modified = pages.find((page) => page.path === '/blog')?.modified;
    return [
      '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>',
      '<title>' + xml(head.title) + '</title>',
      '<link>' + xml(origin + '/blog') + '</link>',
      '<atom:link href="' + xml(origin + '/feed.xml') + '" rel="self" type="application/rss+xml"/>',
      '<description>' + xml(head.description) + '</description>',
      modified ? '<lastBuildDate>' + new Date(modified).toUTCString() + '</lastBuildDate>' : '',
      '<language>en</language>',
      ...posts.map((post) => {
        const link = xml(origin + post.path);
        return [
          '<item><title>' + xml(post.title) + '</title>',
          '<link>' + link + '</link><guid isPermaLink="true">' + link + '</guid>',
          '<description>' + xml(post.summary) + '</description>',
          ...(post.topics ?? []).map((topic) => '<category>' + xml(topic) + '</category>'),
          post.date ? '<pubDate>' + new Date(post.date).toUTCString() + '</pubDate>' : '',
          '</item>'
        ].join('');
      }),
      '</channel></rss>'
    ].join('\n');
  });
}
