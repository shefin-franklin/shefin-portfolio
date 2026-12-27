import { lab } from '../lab/registry.ts';
export const catalog = {
  eventforge: {
    title: 'EventForge',
    icon: 'calendar',
    description:
      'Discover events, manage registrations, scan QR tickets and issue attendance certificates.'
  },
  split: {
    title: 'SplitLedger',
    icon: 'creditCard',
    description: 'Split group expenses by shares, balance payments and export a settlement plan.'
  },
  csv: {
    title: 'CSV Studio',
    icon: 'dashboard',
    description:
      'Explore spreadsheets, clean duplicates, sort rows and export CSV or JSON on your device.'
  },
  study: {
    title: 'Study Deck',
    icon: 'post',
    description:
      'Create flashcards, import questions from CSV, shuffle practice rounds and retry missed cards.'
  },
  compare: {
    title: 'Text Compare',
    icon: 'text',
    description: 'Compare drafts or code line by line, filter changes and download a text report.'
  },
  attendance: {
    title: 'Attendance Planner',
    icon: 'checks',
    description:
      'Track class attendance by course and calculate how many sessions you need to reach your target.'
  },
  contrast: {
    title: 'Contrast Studio',
    icon: 'palette',
    description: 'Check WCAG color contrast, preview accessible text and export CSS colors.'
  },
  resume: {
    title: 'ResumeForge',
    icon: 'post',
    description:
      'Build a resume with a live preview, check it against a job description and download a PDF.'
  },
  image: {
    title: 'Image Studio',
    icon: 'photoEdit',
    description:
      'Crop, resize, adjust colors and add watermarks. Compress or convert a batch of images in your browser.'
  },
  pdf: {
    title: 'PDF Studio',
    icon: 'fileTypePdf',
    description: 'Organize PDFs, extract text or images and print compact handouts.'
  },
  photo: {
    title: 'PhotoFit',
    icon: 'media',
    description: 'Crop a passport photo or resize a signature to fit an application form.'
  },
  invoice: {
    title: 'InvoiceCraft',
    icon: 'fileTypeDoc',
    description: 'Manage clients, save drafts and create multi-page GST invoices.'
  },
  card: {
    title: 'CardForge',
    icon: 'creditCard',
    description: 'Design a digital business card with a scannable contact and a vCard file.'
  },
  certificates: {
    title: 'Certificate Studio',
    icon: 'badgeCheck',
    description: 'Turn a CSV roster into personalised certificates with verification links.'
  },
  ...lab
} as const;
export type Studio = keyof typeof catalog;
export const tools = Object.keys(catalog) as Studio[];

// These applications retain their standalone routes and sitemap entries.
const standalone = {
  qr: {
    title: 'QR code generator',
    icon: 'qrCode',
    href: '/qr',
    description: 'Create, customize and download QR codes for links, text and more.'
  },
  shortener: {
    title: 'URL shortener',
    icon: 'link',
    href: '/url-shortener',
    description: 'Create short links, manage destinations and track clicks.'
  },
  bio: {
    title: 'Link in bio',
    icon: 'profile',
    href: '/link-in-bio',
    description: 'Publish one page for your work, links and social profiles.'
  },
  gradescope: {
    title: 'GradeScope',
    icon: 'trendingUp',
    href: '/gradescope',
    description: 'Calculate your KTU B.Tech SGPA and CGPA and plan your target grades.'
  }
} as const;
export const directory = { ...catalog, ...standalone };
export type ToolId = keyof typeof directory;
export const toolIds = Object.keys(directory) as ToolId[];

export function toolPath(id: ToolId) {
  const tool = directory[id];
  return 'href' in tool ? tool.href : '/tools/' + id;
}

export function isToolPath(path: string) {
  return (
    path === '/tools' ||
    path.startsWith('/tools/') ||
    Object.values(standalone).some((tool) => tool.href === path)
  );
}
