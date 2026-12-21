import type { Entry } from './entries.ts';

export const qrProject = {
  slug: 'qr-code-generator',
  app: '/qr',
  demo: 'https://www.shefin.dev/qr',
  image: '/qr-generator.png',
  title: 'QR code generator',
  summary:
    'Create a QR code for a link, a contact or a Wi-Fi network. Check the finished artwork, download it for print, or manage access to a private message.'
};

export function isQrProject(item: Pick<Entry, 'slug' | 'demo'>) {
  return item.slug === qrProject.slug || item.demo?.replace(/\/$/, '') === qrProject.demo;
}

// Used for new portfolios, the sample picker and the one-time project migration.
// After seeding, all public copy comes from the editable project.
export const qrEntry: Entry = {
  slug: qrProject.slug,
  title: qrProject.title,
  summary: qrProject.summary,
  published: true,
  tags: 'Next.js, TypeScript, Express, MongoDB, Web Crypto',
  url: 'https://github.com/shefin-franklin/shefin-portfolio/tree/main/client/src/features/qr',
  demo: qrProject.demo,
  cover: 'qr',
  content: [
    'A printed QR code can outlive the event it was made for. I wanted a way to pause a link after the event, while keeping everyday codes like a Wi-Fi login usable without a server.',
    'Direct codes store the information in the image. You can create a website link, contact card, phone number, email, SMS, Wi-Fi network, social profile, map location or plain text without an account. Anyone with the image can read that information.',
    'Sign in to create an online code for a copyable message or a list of up to ten HTTPS destinations. You can add a password, cap the number of opens or choose an expiry time. Recipients do not need an account.',
    'The browser encrypts the content before uploading it. For a limited code, the visitor confirms the open so a link preview does not use a scan. MongoDB checks availability and claims a scan in one operation, even when two people try the last scan together.',
    'Try changing the colours and watch the scan check. Signed-in users can add a logo, adjust the patterns and export a scalable SVG or a PNG up to 4096 pixels. I use jsQR to read the rendered artwork, including the logo. Test the printed size on a phone too.',
    'Save the image or link before leaving the editor. My codes shows open counts and remaining scans and lets you pause, resume or revoke access. It cannot recover a lost password or recreate the original link.'
  ].join('\n\n')
};
