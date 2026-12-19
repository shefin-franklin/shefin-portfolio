// A nested path keeps the built-in tool separate from editable /projects/[slug] URLs.
export const qrProject = {
  href: '/projects/tools/qr-code-generator',
  app: '/qr',
  image: '/qr-generator.png',
  title: 'QR code generator',
  summary:
    'Create QR codes for links, contacts, Wi-Fi and more. Add your logo, check the scan and download a PNG or SVG.',
  topics: ['Next.js', 'TypeScript']
};

export const qrGuide = [
  'I built this tool to make a QR code that fits a design and still scans reliably. You can change the colours and download a standard PNG without an account. Sign in for custom patterns, corners, logos, high-resolution downloads and SVG export. Adding a centre logo automatically increases error correction.',
  'Choose a website, text, contact card, phone number, email, SMS, Wi-Fi network, social profile, map location or a list of links. Signed-in users can create a text page with a copy button. The offline option stores plain text for readers that support it.',
  'Multi-link codes show up to ten HTTPS destinations before you choose one. For any QR type, open Security & limits to set a scan limit, expiry time or password. Use My codes to check opens, pause, resume or revoke a code. Recipients can scan without an account. Share the password separately. The code expires as soon as either limit is reached.',
  'The preview uses jsQR to read the finished artwork. Check the scan result, then export a PNG at up to 4096 pixels or a scalable SVG. Before printing, test the code on a phone at its final size.'
];
