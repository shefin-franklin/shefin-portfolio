export const catalog = {
  eventforge: {
    title: 'EventForge',
    icon: 'calendar',
    description: 'Manage registrations, scan QR tickets and issue attendance certificates.'
  },
  resume: {
    title: 'ResumeForge',
    icon: 'post',
    description: 'Build a resume, compare it with a job description and export a PDF.'
  },
  image: {
    title: 'Image Studio',
    icon: 'photoEdit',
    description: 'Crop, resize and watermark images, or compress and convert them in batches.'
  },
  pdf: {
    title: 'PDF Studio',
    icon: 'fileTypePdf',
    description: 'Organize PDFs, extract text or images and print compact handouts.'
  },
  certificates: {
    title: 'Certificate Studio',
    icon: 'badgeCheck',
    description: 'Turn a CSV roster into personalised certificates with verification links.'
  },
  invoice: {
    title: 'InvoiceCraft',
    icon: 'fileTypeDoc',
    description: 'Manage clients, save drafts and create multi-page GST invoices.'
  },
  csv: {
    title: 'CSV Studio',
    icon: 'dashboard',
    description: 'Sort spreadsheets, remove duplicate rows and export CSV or JSON.'
  },
  compare: {
    title: 'Text Compare',
    icon: 'text',
    description: 'Compare drafts or code line by line, filter changes and download a text report.'
  },
  contrast: {
    title: 'Contrast Studio',
    icon: 'palette',
    description: 'Check WCAG color contrast, preview accessible text and export CSS colors.'
  },
  photo: {
    title: 'PhotoFit',
    icon: 'media',
    description: 'Crop a passport photo or resize a signature to fit an application form.'
  },
  card: {
    title: 'CardForge',
    icon: 'creditCard',
    description: 'Design a digital business card with a scannable contact and a vCard file.'
  },
  split: {
    title: 'SplitLedger',
    icon: 'creditCard',
    description: 'Split group expenses by shares, balance payments and export a settlement plan.'
  },
  study: {
    title: 'Study Deck',
    icon: 'post',
    description: 'Build flashcards from a CSV, practise in rounds and review missed questions.'
  },
  attendance: {
    title: 'Attendance Planner',
    icon: 'checks',
    description: 'Track attendance by course and plan the sessions needed to reach your target.'
  }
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
