export type Kind =
  | 'Link'
  | 'Text'
  | 'Contact'
  | 'Phone'
  | 'Email'
  | 'SMS'
  | 'Wi-Fi'
  | 'Social'
  | 'Multi-link'
  | 'Location';
export type Fields = Record<string, string>;
export type Destination = { label: string; url: string };
export const networks = {
  Instagram: 'https://www.instagram.com/',
  LinkedIn: 'https://www.linkedin.com/in/',
  GitHub: 'https://github.com/',
  YouTube: 'https://www.youtube.com/@',
  X: 'https://x.com/',
  Facebook: 'https://www.facebook.com/',
  WhatsApp: 'https://wa.me/'
};

export function website(input: string) {
  const value = input.trim();
  let url;
  try {
    url = new URL(/^[a-z][\w+.-]*:\/\//i.test(value) ? value : 'https://' + value);
  } catch {
    throw Error('Enter a valid website address.');
  }
  if (
    value.startsWith('/') ||
    url.hostname.split('.').some((part) => !part) ||
    !['https:', 'http:'].includes(url.protocol) ||
    !url.hostname.includes('.') ||
    url.username ||
    url.password ||
    /[\s\\]/.test(value) ||
    /^[a-z][\w+.-]*:(?!\/\/|\d)/i.test(value)
  )
    throw Error('Enter a valid website address.');
  return url.href;
}

function telephone(input: string) {
  const number = input.replace(/[\s().-]/g, '');
  if (!/^\+?\d{3,15}$/.test(number)) throw Error('Enter a valid phone number with country code.');
  return number;
}

function email(input: string) {
  if (!/^[^\s@?#&]+@[^\s@?#&]+\.[^\s@?#&]+$/.test(input))
    throw Error('Enter a valid email address.');
  return input;
}

const escapeWifi = (s: string) => s.replace(/[\\;,:"]/g, '\\$&');

function cardText(value: string) {
  return value
    .trim()
    .replace(/[\\;,]/g, '\\$&')
    .replace(/\r\n?|\n/g, '\\n');
}

// Validate on both sides of the QR. Scanned fragments can come from anyone.
function validateLinks(input: unknown): Destination[] {
  if (!Array.isArray(input) || input.length < 2 || input.length > 10)
    throw Error('Add between 2 and 10 links.');
  return input.map((item) => {
    if (typeof item?.url !== 'string' || typeof item.label !== 'string' || item.label.length > 60)
      throw Error('Invalid link details.');
    return { label: item.label.trim(), url: website(item.url) };
  });
}

export function readLinks(hash: string) {
  if (hash.length > 4096) throw Error('Invalid link list.');
  const bytes = Uint8Array.from(
    atob(hash.slice(1).replaceAll('-', '+').replaceAll('_', '/')),
    (c) => c.charCodeAt(0)
  );
  return validateLinks(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
}

/** Encode only the selected form. Other tabs can retain drafts without leaking fields. */
export function payload(kind: Kind, fields: Fields, links: Destination[], origin: string) {
  const get = (key: string) => fields[key]?.trim() || '';
  const query = (...keys: string[]) =>
    keys
      .filter((key) => get(key))
      .map((key) => key + '=' + encodeURIComponent(get(key)))
      .join('&');
  switch (kind) {
    case 'Link':
      return website(get('url'));
    case 'Text':
      if (!get('text')) throw Error('Enter some text to generate a code.');
      return fields.text;
    case 'Phone':
      return 'tel:' + telephone(get('phone'));
    case 'SMS':
      return 'sms:' + telephone(get('phone')) + (get('body') ? '?' + query('body') : '');
    case 'Email': {
      const params = query('subject', 'body');
      return 'mailto:' + email(get('email')) + (params ? '?' + params : '');
    }
    case 'Contact': {
      const first = cardText(get('first')),
        last = cardText(get('last'));
      if (!first && !last) throw Error('Enter a name for the contact.');
      return (
        [
          'BEGIN:VCARD',
          'VERSION:3.0',
          'N:' + last + ';' + first + ';;;',
          'FN:' + [first, last].filter(Boolean).join(' '),
          get('company') && 'ORG:' + cardText(get('company')),
          get('phone') && 'TEL;TYPE=CELL:' + telephone(get('phone')),
          get('email') && 'EMAIL:' + cardText(email(get('email'))),
          get('url') && 'URL:' + website(get('url')),
          'END:VCARD'
        ]
          .filter(Boolean)
          .join('\r\n') + '\r\n'
      );
    }
    case 'Wi-Fi': {
      const security = get('security') || 'WPA';
      if (!fields.ssid) throw Error('Enter the network name.');
      if (security !== 'nopass' && !fields.password) throw Error('Enter the Wi-Fi password.');
      return (
        'WIFI:T:' +
        security +
        ';S:' +
        escapeWifi(fields.ssid) +
        ';' +
        (security === 'nopass' ? '' : 'P:' + escapeWifi(fields.password) + ';') +
        (get('hidden') ? 'H:true;' : '') +
        ';'
      );
    }
    case 'Social': {
      const network = (get('network') || 'Instagram') as keyof typeof networks;
      const handle = get('handle');
      if (/^https?:\/\//i.test(handle)) return website(handle);
      if (network === 'WhatsApp') return networks.WhatsApp + telephone(handle).replace(/^\+/, '');
      if (!/^@?[\p{L}\p{N}._-]+$/u.test(handle))
        throw Error('Enter a username or full profile link.');
      return networks[network] + encodeURIComponent(handle.replace(/^@/, ''));
    }
    case 'Multi-link': {
      const list = validateLinks(links);
      // The fragment travels with the QR and is never needed by the web server.
      const bytes = new TextEncoder().encode(JSON.stringify(list));
      if (bytes.length > 2200) throw Error('Use fewer or shorter links.');
      const data = btoa(String.fromCharCode(...bytes))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replace(/=+$/, '');
      return origin + '/qr/links#' + data;
    }
    case 'Location':
      if (!get('place')) throw Error('Enter a place or address.');
      return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(get('place'));
  }
}
