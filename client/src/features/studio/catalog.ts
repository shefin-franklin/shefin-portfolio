// Listing order is the default browsing order. Each tool owns one public URL.
export const directory = {
  eventforge: {
    title: 'EventForge',
    group: 'Events',
    icon: 'calendar',
    description: 'Publish events, manage registrations and scan QR tickets at check-in.',
    keywords: 'attendance booking workshops'
  },
  resume: {
    title: 'ResumeForge',
    group: 'Documents',
    icon: 'post',
    description: 'Build a resume, match it to a job description and download a PDF.',
    keywords: 'cv résumé ats'
  },
  image: {
    title: 'Image Studio',
    group: 'Documents',
    icon: 'photoEdit',
    description: 'Crop, compress and convert images, or prepare passport photos and signatures.',
    keywords: 'design resize watermark batch photofit jpeg png webp'
  },
  formforge: {
    title: 'FormForge',
    group: 'Events',
    icon: 'checks',
    description: 'Build forms and graded quizzes, collect responses and issue certificates.',
    keywords: 'survey feedback signup registration poll upload'
  },
  pdf: {
    title: 'PDF Studio',
    group: 'Documents',
    icon: 'fileTypePdf',
    description: 'Reorder pages, extract text and images, or print compact handouts.',
    keywords: 'merge split compress export'
  },
  certificates: {
    title: 'Certificate Studio',
    group: 'Events',
    icon: 'badgeCheck',
    description: 'Turn a CSV roster into personalized certificates with verification links.',
    keywords: 'bulk participants attendance'
  },
  invoice: {
    title: 'InvoiceCraft',
    group: 'Documents',
    icon: 'fileTypeDoc',
    description: 'Create GST invoices, save drafts and manage client details.',
    keywords: 'billing tax pdf'
  },
  csv: {
    title: 'CSV Studio',
    group: 'Data',
    icon: 'dashboard',
    description: 'Clean, sort and filter CSV, TSV or JSON data before exporting it.',
    keywords: 'spreadsheet duplicates'
  },
  split: {
    title: 'SplitLedger',
    group: 'Data',
    icon: 'creditCard',
    description: 'Divide shared expenses and calculate who pays whom.',
    keywords: 'settle balances group bills'
  },
  gradescope: {
    title: 'GradeScope',
    group: 'Data',
    icon: 'trendingUp',
    href: '/gradescope',
    description: 'Calculate your KTU B.Tech SGPA and CGPA and plan target grades.',
    keywords: 'education university college semester marks'
  },
  qr: {
    title: 'QR Code Generator',
    group: 'Sharing',
    icon: 'qrCode',
    href: '/qr',
    description: 'Design and download QR codes for links, contact details and more.',
    keywords: 'card vcard wifi'
  },
  shortener: {
    title: 'URL Shortener',
    group: 'Sharing',
    icon: 'link',
    href: '/url-shortener',
    description: 'Create short links, update destinations and track clicks.',
    keywords: 'redirect analytics'
  },
  bio: {
    title: 'Link in Bio',
    group: 'Sharing',
    icon: 'profile',
    href: '/link-in-bio',
    description: 'Publish a single page for your work, links and social profiles.',
    keywords: 'website portfolio'
  }
} as const;
export type ToolId = keyof typeof directory;
export type Studio = {
  [K in ToolId]: 'href' extends keyof (typeof directory)[K] ? never : K;
}[ToolId];
export const toolIds = Object.keys(directory) as ToolId[];
export const groups = [...new Set(toolIds.map((id) => directory[id].group))];
export type Group = (typeof groups)[number] | 'All' | 'Pinned';

export function toolPath(id: ToolId) {
  const tool = directory[id];
  return 'href' in tool ? tool.href : '/tools/' + id;
}

const paths = new Set(toolIds.map(toolPath));
export function isToolPath(path: string) {
  return path === '/tools' || path.startsWith('/tools/') || paths.has(path);
}

export function parseGroup(value: string | null): Group {
  if (value === 'Pinned') return value;
  if (value === 'Images' || value === 'Design') return 'Documents';
  if (value === 'Education') return 'Data';
  return groups.find((group) => group === value) ?? 'All';
}

export function parsePins(raw: string | null) {
  const value: unknown = JSON.parse(raw ?? '[]');
  if (!Array.isArray(value)) return [];
  const ids = new Set(value);
  if (ids.has('photo')) ids.add('image');
  if (ids.has('card')) ids.add('qr');
  return toolIds.filter((id) => ids.has(id));
}

const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const index = toolIds.map((id) => {
  const { title, description, group, keywords } = directory[id];
  return { id, group, text: normalize([title, description, group, keywords, id].join(' ')) };
});
export function findTools(query: string, group: Group, pins: readonly ToolId[]) {
  const terms = normalize(query).trim().split(/\s+/);
  const pinned = new Set(pins);
  return index
    .filter(
      (tool) =>
        (group === 'All' || (group === 'Pinned' ? pinned.has(tool.id) : tool.group === group)) &&
        terms.every((term) => tool.text.includes(term))
    )
    .map((tool) => tool.id)
    .toSorted((a, b) => Number(pinned.has(b)) - Number(pinned.has(a)));
}
