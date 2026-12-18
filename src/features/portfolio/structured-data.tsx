import { labels } from '../../../server/src/shared/page-head';
import { pagePreview } from './previews';
import { entryTopics, type Entry, type Section, type Summary } from './entries';
import type { VisiblePage } from '../../../server/src/shared/public-page';

/** Use the same canonical author and website identifiers on every public URL. */
function graphFor(page: VisiblePage, origin: string) {
  const site = page.profile;
  const home = origin + '/';
  const author = { '@id': home + '#author' };
  const website = { '@id': home + '#website' };
  const head = pagePreview(page, origin);
  const { url: imageUrl, width, height } = head.image;
  const image = { '@type': 'ImageObject', url: imageUrl, width, height };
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
    dateModified: page.modified,
    primaryImageOfPage: image,
    thumbnailUrl: imageUrl,
    isPartOf: website
  };
  // Use one identity for each work wherever it appears, including featured cards.
  function describeWork(section: Section, entry: Summary | Entry) {
    const topics = 'topics' in entry ? entry.topics : entryTopics(entry);
    const base = origin + '/' + section;
    const url = base + '/' + entry.slug;
    return {
      '@type': section === 'blog' ? 'BlogPosting' : 'CreativeWork',
      '@id': url + '#work',
      url,
      name: entry.title,
      headline: entry.title,
      description: entry.summary,
      author,
      inLanguage: 'en',
      datePublished: entry.date,
      keywords: topics.length ? topics : undefined,
      mainEntityOfPage: { '@id': url + '#page' },
      isPartOf: { '@id': base + '#page' }
    };
  }
  if (page.kind === 'home') {
    const featured = [
      ...page.projects.map((entry) => describeWork('projects', entry)),
      ...page.blog.map((entry) => describeWork('blog', entry))
    ];
    graph.push({
      '@type': 'ProfilePage',
      '@id': home + '#page',
      ...common,
      url: home,
      mainEntity: author,
      hasPart: featured.length ? featured : undefined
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
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: page.items.length,
        itemListElement: page.items.map((entry, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: base + '/' + entry.slug,
          name: entry.title,
          item: describeWork(section, entry)
        }))
      }
    });
    return graph;
  }

  const { item } = page;
  const work = describeWork(section, item);
  // Project links can point to docs, a repository or a demo. Keep the local page canonical.
  const links = [item.url, section === 'projects' && item.demo].filter(Boolean);
  graph.push({
    '@type': 'WebPage',
    ...webPage,
    mainEntity: { '@id': work['@id'] },
    relatedLink: links.length ? links : undefined
  });
  graph.push({ ...work, image, dateModified: page.modified });
  return graph;
}

/** Render on the server and refresh on edits. Escape markup from author-supplied text. */
export function StructuredData({ page, origin }: { page: VisiblePage; origin: string }) {
  const data = { '@context': 'https://schema.org', '@graph': graphFor(page, origin) };
  // React hoists these tags to the head and removes obsolete values on a live edit.
  const post = page.section === 'blog' && page.item;
  return (
    <>
      {post && (
        <>
          {post.date && <meta property='article:published_time' content={post.date} />}
          {page.modified && <meta property='article:modified_time' content={page.modified} />}
          {entryTopics(post).map((topic) => (
            <meta key={topic} property='article:tag' content={topic} />
          ))}
        </>
      )}
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
      />
    </>
  );
}
