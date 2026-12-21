import { contrast, defaults, renderSvg } from '../shared/qr-graphics.ts';
import { onlineContent, payload, type Kind } from '../shared/qr-payload.ts';
import type { CodeInput } from '../schemas/qr-api.ts';

const kinds = {
  url: 'Link',
  text: 'Text',
  phone: 'Phone',
  email: 'Email',
  sms: 'SMS',
  contact: 'Contact',
  wifi: 'Wi-Fi',
  location: 'Location',
  social: 'Social',
  'multi-link': 'Multi-link'
} as const satisfies Record<CodeInput['content']['type'], Kind>;

export class InvalidQr extends Error {}

// Convert the wire format to the studio's fields, including its string-valued
// checkbox. Only the selected type's validated fields enter the QR payload.
export function encodeContent(content: CodeInput['content'], managed: boolean) {
  const kind = kinds[content.type];
  const links = content.type === 'multi-link' ? content.links : [];
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(content)) {
    if (key !== 'type' && key !== 'links') fields[key] = String(value);
  }
  try {
    if (!managed) return payload(kind, fields);
    const validated = onlineContent(kind, fields, links);
    return JSON.stringify({ kind, fields: validated.fields, links: validated.links });
  } catch (err) {
    // These validators emit fixed messages without reflecting the input.
    throw new InvalidQr(
      err instanceof Error && !(err instanceof URIError) ? err.message : 'Invalid QR content.'
    );
  }
}

async function sanitizeLogo(data: string) {
  const bytes = Buffer.from(data.slice('data:image/png;base64,'.length), 'base64');
  if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a')
    throw new InvalidQr('Use a PNG logo.');
  const { default: sharp } = await import('sharp');
  try {
    const logo = await sharp(bytes, { limitInputPixels: 1024 * 1024 })
      .resize(384, 384, { fit: 'contain', background: '#00000000' })
      .png()
      .toBuffer();
    return 'data:image/png;base64,' + logo.toString('base64');
  } catch {
    throw new InvalidQr('Provide a valid PNG logo up to one megapixel.');
  }
}

export async function renderImage(
  value: string,
  input: Pick<CodeInput, 'design' | 'size' | 'format'>
) {
  const design = { ...defaults, ...input.design };
  if (contrast(design) < 4.5)
    throw new InvalidQr('Use a darker foreground and lighter background.');
  if (design.logo) design.logo = await sanitizeLogo(design.logo);
  let artwork;
  try {
    artwork = renderSvg(value, design, input.size);
  } catch {
    throw new InvalidQr('Shorten the content or reduce error correction.');
  }
  if (input.size < artwork.side * 4)
    throw new InvalidQr('Increase image size or shorten the content.');
  const buffer = Buffer.from(artwork.svg);
  if (input.format === 'svg') return { type: 'image/svg+xml', buffer };
  const { default: sharp } = await import('sharp');
  return { type: 'image/png', buffer: await sharp(buffer).png().toBuffer() };
}
