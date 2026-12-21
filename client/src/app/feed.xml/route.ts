import { discoveryResponse, xml } from '@/features/portfolio/seo/discovery';

export const dynamic = 'force-dynamic';

/** Keep the author's publishing order and use stable canonical links as RSS identifiers. */
export function GET() {
  return discoveryResponse('application/rss+xml', (origin, { name, posts }) =>
    [
      '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>',
      '<title>' + xml(name) + ' | Web Development Blog</title>',
      '<link>' + xml(origin + '/blog') + '</link>',
      '<atom:link href="' + xml(origin + '/feed.xml') + '" rel="self" type="application/rss+xml"/>',
      '<description>Web development notes by ' + xml(name) + '.</description>',
      '<language>en</language>',
      ...posts.map((post) => {
        const link = xml(origin + post.path);
        return [
          '<item><title>' + xml(post.title) + '</title>',
          '<link>' + link + '</link><guid isPermaLink="true">' + link + '</guid>',
          '<description>' + xml(post.summary) + '</description>',
          post.date ? '<pubDate>' + new Date(post.date).toUTCString() + '</pubDate>' : '',
          '</item>'
        ].join('');
      }),
      '</channel></rss>'
    ].join('\n')
  );
}
