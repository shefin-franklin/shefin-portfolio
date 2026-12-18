import type { DiscoveryIndex } from './discovery';

// Keep editable fields on one line and prevent them from creating Markdown links or HTML.
function plain(value: string) {
  return value
    .replace(/[\s\p{Cc}]+/gu, ' ')
    .trim()
    .replace(/[\\[\]<>`*_]/g, '\\$&');
}

/** The public HTML pages remain the canonical sources for citations. */
export function renderLlms(origin: string, { name, profile, projects, posts }: DiscoveryIndex) {
  const lines = ['# ' + plain(name), ''];
  if (profile) {
    lines.push(
      '> ' + plain(profile.bio),
      '',
      'Education — ' + plain(profile.degree) + ', ' + plain(profile.college),
      ''
    );
  }

  function links(entries: DiscoveryIndex['posts']) {
    return entries.map(({ path, title, summary, date, topics }) => {
      const context = [date, topics?.map(plain).join(', ')].filter(Boolean).join(' · ');
      return `- [${plain(title)}](${origin}${path}) — ${plain(summary)}${context ? ' (' + context + ')' : ''}`;
    });
  }

  lines.push(
    '## Portfolio',
    '',
    `- [About ${plain(name)}](${origin}/)`,
    `- [All projects](${origin}/projects)`,
    `- [All posts](${origin}/blog)`
  );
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
