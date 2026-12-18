import { labels } from './page-head';
import { previewSchema } from './previews';
import { entryTopics } from './entries';
import type { VisiblePage } from '../../../server/src/shared/public-page';

/** Keep JSON-LD in the server HTML and in sync with subsequent public edits. */
export function StructuredData({ page, origin }: { page: VisiblePage; origin: string }) {
  const site = page.profile;
  const profiles = site.links;
  const person = {
    '@type': 'Person',
    '@id': origin + '/#author',
    name: site.name,
    alternateName: site.name.split(' ')[0],
    url: origin + '/',
    sameAs: profiles.length ? profiles.map(({ url }) => url) : undefined,
    description: site.bio,
    affiliation: { '@type': 'CollegeOrUniversity', name: site.college }
  };
  const website = {
    '@type': 'WebSite',
    '@id': origin + '/#website',
    name: site.name + ' Portfolio',
    alternateName: site.name,
    url: origin + '/',
    author: { '@id': person['@id'] }
  };
  const graph: object[] = [person, website];
  if (page.kind !== 'home') {
    const { section } = page;
    const base = origin + '/' + section;
    if (page.kind === 'detail') {
      const { item } = page;
      const { slug } = item;
      const url = base + '/' + slug;
      graph.push({
        '@type': section === 'blog' ? 'BlogPosting' : 'CreativeWork',
        name: item.title,
        headline: item.title,
        url,
        mainEntityOfPage: url,
        author: { '@id': person['@id'] },
        description: item.summary,
        keywords: entryTopics(item),
        datePublished: item.date,
        image: origin + '/share/' + section + '/' + slug,
        isPartOf: { '@id': website['@id'] }
      });
      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: [
          ['Home', origin + '/'],
          [labels[section], base],
          [item.title, url]
        ].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item }))
      });
    } else
      graph.push({
        '@type': 'CollectionPage',
        ...previewSchema(origin, section),
        url: base,
        name: labels[section] + ' | ' + site.name,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: page.items.map((i, n) => ({
            '@type': 'ListItem',
            position: n + 1,
            url: base + '/' + i.slug,
            name: i.title
          }))
        }
      });
  } else
    graph.push({
      '@type': 'ProfilePage',
      url: origin + '/',
      ...previewSchema(origin),
      mainEntity: { '@id': person['@id'] }
    });
  return (
    <script
      type='application/ld+json'
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(
          /</g,
          '\\u003c'
        )
      }}
    />
  );
}
