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
    icon: 'qrCode',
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
