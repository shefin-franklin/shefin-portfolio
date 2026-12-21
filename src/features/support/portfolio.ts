import type { discovery } from '#shared/discovery';
import type { Topic } from '#shared/support';
import model from './intent.json' with { type: 'json' };
import { words } from './words.ts';

export type Directory = ReturnType<typeof discovery>;
export const labels = {
  about: 'About Shefin',
  education: 'Education',
  skills: 'Tech stack',
  projects: 'Projects',
  blog: 'Blog posts',
  profiles: 'Social profiles'
};
export type Subject = keyof typeof labels;
type Intent = Subject | 'contact' | 'unknown';
export type Search = { subject: Subject; terms?: string[]; offset?: number };
export type Resource = { title: string; path: string; summary?: string };
export type Answer = { text: string; resources?: Resource[]; more?: Search };

const weights = new Map(Object.entries(model.rows));

// A TF.js-trained linear classifier. Summing the rows for present words is the
// sparse version of XW. The best two logits must be far enough apart to act.
export function intent(input: string): Intent {
  const scores = model.labels.map(() => 0);
  for (const token of words(input)) {
    weights.get(token)?.forEach((weight, i) => {
      scores[i] += weight;
    });
  }
  const [best, second] = scores.toSorted((a, b) => b - a);
  if (best < 100 || best - second < 90) return 'unknown';
  return model.labels[scores.indexOf(best)] as Intent;
}

// Exclude browsing language from keyword search. Keep technical terms and
// project names so queries like “blog posts on Next.js” still filter the list.
const generic = new Set(
  words(`
  author shefin franklin portfolio blogs blog projects project apps application applications
  recent latest newest featured popular all articles article posts post read reading find list
  work writing write written tutorials development notes made built build builds examples explore
  see anything related topic site website websites some like available other published share
  looking based uses search showcase shipped make develop demos previous side web guides essays
`)
);
const pageSize = 3;

// Tool troubleshooting and account actions take priority over loose matches.
// Follow-ups inherit a section, never another visitor's query or a raw URL.
export function portfolioQuery(
  input: string,
  topic: Topic,
  previous?: Search,
  directory?: Directory
): Search | 'contact' | undefined {
  const q = input.toLowerCase().trim();
  if (topic === 'contact') return 'contact';
  if (topic === 'social' || topic === 'account') return;
  if (/^shefin( franklin)?[.!?]?$/.test(q)) return { subject: 'about' };
  if (topic === 'profile' && !/\b(github|linkedin|socials?)\b/.test(q)) return;
  if (
    /\b(linkedin|github)\b/.test(q) &&
    !/\b(login|log in|sign ?in|projects?|posts?|articles?|blog|oauth)\b/.test(q)
  )
    return { subject: 'profiles' };
  if (
    previous &&
    ['projects', 'blog'].includes(previous.subject) &&
    /^(?:show |see )?(?:me )?(more|next)(?: results)?[.!?]?$/.test(q)
  ) {
    return { ...previous, offset: (previous.offset ?? 0) + pageSize };
  }
  const section = /\b(blog|posts?|articles?|tutorials?)\b/.test(q)
    ? 'blog'
    : /\bprojects?\b/.test(q)
      ? 'projects'
      : undefined;
  if (
    !section &&
    !['projects', 'blog', 'unknown', 'profile', 'links', 'qr', 'api', 'hello'].includes(topic)
  )
    return;
  if (!section && ['qr', 'links', 'api'].includes(topic) && !/\bsocial links\b/.test(q)) return;
  let subject: Intent = section ?? intent(q);
  if (subject === 'contact') return 'contact';
  if (subject === 'profiles' && /\b(log ?in|sign ?in)\b/.test(q)) return;
  if (subject === 'unknown') {
    if (topic === 'projects' && /\bshefin\b/.test(q)) return { subject: 'about' };
    if (topic === 'projects' || topic === 'blog') subject = topic;
    else if (topic === 'unknown' && directory) {
      const terms = words(input);
      const tagged = (entry: Directory['projects'][number]) =>
        entry.topics.some((tag) => words(tag).some((token) => terms.includes(token)));
      const project = directory.projects.some(tagged);
      const post = directory.posts.some(tagged);
      if (!project && !post) return;
      subject = post && (!project || previous?.subject === 'blog') ? 'blog' : 'projects';
    } else return;
  }
  if (subject !== 'projects' && subject !== 'blog') return { subject };
  const terms = words(input)
    .filter((word) => !generic.has(word))
    .map((word) => (word === 'auth' ? 'authentication' : word === 'color' ? 'colour' : word));
  return { subject, terms };
}

function ranked(items: Directory['projects'], terms: string[]) {
  if (!terms.length) return items;
  return items
    .map((item) => {
      const title = words(item.title),
        tags = words(item.topics.join(' ')),
        summary = words(item.summary);
      const score = terms.reduce(
        (sum, term) =>
          sum +
          (title.includes(term) ? 5 : tags.includes(term) ? 4 : summary.includes(term) ? 1 : 0),
        0
      );
      return { item, score };
    })
    .filter((row) => row.score > 0)
    .toSorted((a, b) => b.score - a.score)
    .map((row) => row.item);
}

// All links originate in the published index. Never turn question text into a URL.
export function portfolioAnswer(data: Directory, search: Search): Answer {
  const { subject, terms = [], offset = 0 } = search;
  const { name, profile, projects, posts } = data;
  if (subject === 'about')
    return { text: profile.bio, resources: [{ title: name + ' · Portfolio', path: '/' }] };
  if (subject === 'education')
    return {
      text:
        [profile.college, profile.degree].filter(Boolean).join(' — ') ||
        'No education details are published yet.'
    };
  if (subject === 'profiles') {
    const resources = profile.links
      .filter(({ url }) => /^https:\/\//i.test(url))
      .map(({ label, url }) => ({ title: label, path: url }));
    return {
      text: resources.length
        ? 'You can follow ' + name + ' on these profiles.'
        : 'No social profiles are listed. Choose Message support to get in touch.',
      resources
    };
  }
  if (subject === 'skills') {
    const counts = new Map<string, number>();
    for (const item of projects)
      for (const tag of item.topics) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    const tags = [...counts]
      .toSorted((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([tag]) => tag);
    return {
      text: tags.length
        ? 'The most common tags on ' +
          name +
          '’s published projects are ' +
          new Intl.ListFormat('en').format(tags) +
          '.'
        : 'No project tags are published yet.',
      resources: [{ title: 'Browse projects', path: '/projects' }]
    };
  }
  const isBlog = subject === 'blog';
  const section = isBlog ? 'posts' : 'projects';
  const route = new RegExp('^/' + subject + '/[a-z0-9]+(?:-[a-z0-9]+)*$');
  const items = (isBlog ? posts : projects).filter((item) => route.test(item.path));
  const matches = ranked(items, terms);
  const resources = matches.slice(offset, offset + pageSize);
  if (!resources.length)
    return {
      text: offset
        ? 'You’ve reached the end of these results.'
        : items.length
          ? 'I couldn’t find matching ' + section + '. Try another topic or browse the full list.'
          : 'There are no published ' + section + ' yet.',
      resources: items.length ? [{ title: 'Browse ' + section, path: '/' + subject }] : []
    };
  return {
    text: terms.length
      ? matches.length === 1
        ? 'I found one match.'
        : 'I found ' + matches.length + ' matching ' + section + '.'
      : 'Here are ' + name + '’s published ' + section + '.',
    resources,
    more: offset + pageSize < matches.length ? { ...search, offset: offset + pageSize } : undefined
  };
}
