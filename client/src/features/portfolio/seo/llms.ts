import { gradeProject } from '#shared/grade-project';
import { bioProject } from '#shared/bio-project';
import { shortenerProject } from '#shared/shortener-project';
import { qrProject } from '#shared/qr-project';
import { entryParagraphs, entryTopics } from '#shared/entries';
import { pagePath } from '#shared/page-head';
import type { VisiblePage } from '#shared/public-page';
import type { DiscoveryIndex } from './discovery';

// Keep editable fields on one line and prevent them from creating Markdown links or HTML.
function plain(value: string) {
  return value
    .replace(/[\s\p{Cc}]+/gu, ' ')
    .trim()
    .replace(/[\\[\]<>`*_]/g, '\\$&');
}

/** The public HTML pages remain the canonical sources for citations. */
export function renderLlms(
  origin: string,
  { name, profile, projects, posts, pages }: DiscoveryIndex
) {
  const lines = ['# ' + plain(name), ''];
  if (profile) {
    lines.push(
      '> ' + plain(profile.bio),
      '',
      'Education — ' + plain(profile.degree) + ', ' + plain(profile.college),
      ''
    );
  }

  const dates = new Map(pages.map(({ path, modified }) => [path, modified]));
  function links(entries: DiscoveryIndex['posts']) {
    return entries.map(({ path, title, summary, date, topics }) => {
      const modified = dates.get(path);
      const context = [date, modified && 'Updated ' + modified, topics?.map(plain).join(', ')]
        .filter(Boolean)
        .join(' · ');
      return `- [${plain(title)}](${origin}${path}) · [Markdown](${origin}${path}/index.md) — ${plain(summary)}${context ? ' (' + context + ')' : ''}`;
    });
  }

  lines.push(
    '## Portfolio',
    '',
    `- [About ${plain(name)}](${origin}/)`,
    `- [All projects](${origin}/projects)`,
    `- [GradeScope](${origin}${gradeProject.app}) — ${gradeProject.summary}`,
    `- [Link in bio builder](${origin}${bioProject.app}) — ${bioProject.summary}`,
    `- [URL shortener](${origin}${shortenerProject.app}) — ${shortenerProject.summary}`,
    `- [QR code generator](${origin}${qrProject.app}) — ${qrProject.summary}`,
    `- [All posts](${origin}/blog)`
  );
  for (const { label, url } of profile?.links ?? []) {
    const link = markdownLink(label, url);
    if (link) lines.push(link);
  }
  if (projects?.length) lines.push('', '## Projects', '', ...links(projects));
  if (posts.length) lines.push('', '## Blog', '', ...links(posts));
  lines.push(
    '',
    '## Optional',
    '',
    `- [Blog RSS feed](${origin}/feed.xml)`,
    `- [Sitemap](${origin}/sitemap.xml)`,
    ''
  );
  return lines.join('\n');
}

/** A plain-text entry has no author-supplied formatting. Preserve its paragraph
 * boundaries without turning pasted markup into headings, images or links. */
export function renderEntry(origin: string, page: Extract<VisiblePage, { kind: 'detail' }>) {
  const { item, profile, section, modified } = page;
  const canonical = origin + pagePath(section, item.slug);
  const topics = entryTopics(item);
  const lines = [
    '# ' + plain(item.title),
    '',
    'By [' + plain(profile.name) + '](' + origin + '/)',
    '',
    '[Original ' + (section === 'blog' ? 'post' : 'project') + '](' + canonical + ')',
    '',
    '> ' + plain(item.summary),
    ''
  ];
  if (item.date) lines.push('Published ' + item.date, '');
  if (modified) lines.push('Page updated ' + modified, '');
  if (topics.length) lines.push('Topics — ' + topics.map(plain).join(', '), '');
  for (const paragraph of entryParagraphs(item.content)) {
    const text = plain(paragraph).replace(/^(\d*)([.)#+=~-])/, '$1\\$2');
    if (text) lines.push(text, '');
  }
  if (item.url)
    lines.push(markdownLink(section === 'blog' ? 'Related link' : 'View project', item.url));
  if (section === 'projects' && item.demo) lines.push(markdownLink('Live demo', item.demo));
  return lines.join('\n').trimEnd() + '\n';
}

function markdownLink(label: string, value: string) {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return '';
  const href = url.href.replaceAll('(', '%28').replaceAll(')', '%29');
  return '- [' + plain(label) + '](' + href + ')';
}
