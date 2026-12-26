export const catalog = {
  eventforge: {
    title: 'EventForge',
    icon: 'calendar',
    description:
      'Discover events, manage registrations, scan QR tickets and issue attendance certificates.'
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
    description: 'Combine documents, extract pages, rotate, add text or compress a PDF.'
  },
  photo: {
    title: 'PhotoFit',
    icon: 'media',
    description: 'Crop a passport photo or resize a signature to fit an application form.'
  },
  invoice: {
    title: 'InvoiceCraft',
    icon: 'fileTypeDoc',
    description: 'Manage clients, calculate Indian GST and download an itemised invoice.'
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
