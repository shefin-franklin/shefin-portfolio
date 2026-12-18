import { labels, pageHead } from '../../../server/src/shared/page-head';
import { previewSchema } from './previews';
import { entryTopics } from './entries';
import type { VisiblePage } from '../../../server/src/shared/public-page';

/** Use the same canonical author and website identifiers on every public URL. */
function graphFor(page: VisiblePage, origin: string) {
  const site = page.profile;
  const home = origin + '/';
  const author = { '@id': home + '#author' };
  const website = { '@id': home + '#website' };
  const head = pageHead(site, page.section, page.item);
  const graph: object[] = [
    {
      '@type': 'Person',
      ...author,
      name: site.name,
      alternateName: site.name.split(' ')[0],
      url: home,
      sameAs: site.links.length ? site.links.map(({ url }) => url) : undefined,
      description: site.bio,
      affiliation: { '@type': 'CollegeOrUniversity', name: site.college }
    },
    {
      '@type': 'WebSite',
      ...website,
      name: site.name + ' Portfolio',
      alternateName: site.name,
      url: home,
      inLanguage: 'en',
      author
    }
  ];
  const common = {
    name: head.title,
    description: head.description,
    inLanguage: 'en',
    isPartOf: website
  };
  if (page.kind === 'home') {
    graph.push({
      '@type': 'ProfilePage',
      '@id': home + '#page',
      ...common,
      url: home,
      ...previewSchema(origin),
      mainEntity: author
    });
    return graph;
  }

  const { section } = page;
  const base = origin + '/' + section;
  const url = page.kind === 'detail' ? base + '/' + page.item.slug : base;
  const trail = [
    [site.name, home],
    [labels[section], base]
  ];
  if (page.kind === 'detail') trail.push([page.item.title, url]);
  const breadcrumb = { '@id': url + '#breadcrumbs' };
  graph.push({
    '@type': 'BreadcrumbList',
    ...breadcrumb,
    itemListElement: trail.map(([name, item], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item
    }))
  });
  const webPage = { '@id': url + '#page', url, ...common, breadcrumb };
  if (page.kind === 'list') {
    graph.push({
      '@type': 'CollectionPage',
      ...webPage,
      ...previewSchema(origin, section),
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: page.items.length,
        itemListElement: page.items.map((entry, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: base + '/' + entry.slug,
          name: entry.title
        }))
      }
    });
    return graph;
  }

  const { item } = page;
  const work = { '@id': url + '#work' };
  const image = {
    '@type': 'ImageObject',
    url: origin + '/share/' + section + '/' + item.slug,
    width: 1200,
    height: 630
  };
  graph.push({ '@type': 'WebPage', ...webPage, primaryImageOfPage: image, mainEntity: work });
  // Project URLs can point to a live website, documentation or a repository.
  // Describe the work without claiming every link is a source-code repository.
  graph.push({
    '@type': section === 'blog' ? 'BlogPosting' : 'CreativeWork',
    ...work,
    name: item.title,
    headline: item.title,
    url,
    mainEntityOfPage: { '@id': webPage['@id'] },
    author,
    description: item.summary,
    keywords: entryTopics(item),
    datePublished: item.date,
    inLanguage: 'en',
    image,
    isPartOf: { '@id': base + '#page' }
  });
  return graph;
}

/** Render on the server and refresh on edits. Escape markup from author-supplied text. */
export function StructuredData({ page, origin }: { page: VisiblePage; origin: string }) {
  const data = { '@context': 'https://schema.org', '@graph': graphFor(page, origin) };
  return (
    <script
      type='application/ld+json'
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
