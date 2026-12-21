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
    /[\p{Cc}\p{Cf}]/u.test(value) ||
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
  // A mailto target must contain one address and no encoded header delimiters.
  if (
    !/^[^\s@?#&%,;:<>]+@[^\s@?#&%,;:<>]+\.[^\s@?#&%,;:<>]+$/.test(input) ||
    /[\p{Cc}\p{Bidi_Control}]/u.test(input)
  )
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

// Validate during creation and again on scan. Anyone can construct a viewer URL.
export function validateLinks(input: unknown, legacy = false): Destination[] {
  if (!Array.isArray(input) || input.length < 2 || input.length > 10)
    throw Error('Add between 2 and 10 links.');
  return input.map((item) => {
    if (typeof item?.url !== 'string' || typeof item.label !== 'string' || item.label.length > 60)
      throw Error('Invalid link details.');
    const url = website(item.url);
    if (!legacy && !url.startsWith('https://')) throw Error('Use HTTPS for every destination.');
    if (/[\p{Cc}\p{Bidi_Control}]/u.test(item.label)) throw Error('Invalid link label.');
    return { label: item.label.trim(), url };
  });
}

function encodeBytes(bytes: Uint8Array) {
  if (bytes.length > 2200) throw Error('Shorten the content to fit a QR code.');
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

function decodeBytes(token: string) {
  if (token.length > 4096 || !/^[\w-]+$/.test(token)) throw Error('Invalid QR data.');
  const bytes = Uint8Array.from(atob(token.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
    c.charCodeAt(0)
  );
  if (encodeBytes(bytes) !== token) throw Error('Invalid QR data.');
  return bytes;
}

const utf8 = new TextEncoder();
const decode = (bytes: Uint8Array) =>
  new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);

export function readText(hash: string) {
  if (!hash.startsWith('#')) throw Error('Missing text.');
  const text = decode(decodeBytes(hash.slice(1)));
  if (!text.trim()) throw Error('Missing text.');
  return text;
}

// Legacy codes use a fragment. New codes carry a versioned, URL-safe path segment.
export function readLinks(token: string) {
  const legacy = token.startsWith('#');
  if (!legacy && !token.startsWith('v1-')) throw Error('Unknown link format.');
  const bytes = decodeBytes(token.slice(legacy ? 1 : 3));
  return validateLinks(JSON.parse(decode(bytes)), legacy);
}

// The passphrase is never placed in the URL. A fresh salt and nonce are generated
// for each edit, and the browser authenticates the entire list before rendering it.
async function linkKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  if (!globalThis.crypto?.subtle) throw Error('Password protection requires HTTPS.');
  const key = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, [
    'deriveKey'
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt },
    key,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function protectLinks(links: Destination[], password: string, origin: string) {
  const bytes = utf8.encode(JSON.stringify(validateLinks(links)));
  if (bytes.length > 2156) throw Error('Use fewer or shorter links.');
  if (!password || password.trim().length < 12 || password.length > 256)
    throw Error('Use 12 to 256 characters for the password.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await linkKey(password, salt);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  const token = encodeBytes(new Uint8Array([...salt, ...iv, ...new Uint8Array(ciphertext)]));
  return origin + '/qr/links/p1-' + token;
}

export async function unlockLinks(token: string, password: string) {
  if (!token.startsWith('p1-')) throw Error('Invalid protected list.');
  const bytes = decodeBytes(token.slice(3));
  if (bytes.length <= 44) throw Error('Invalid protected list.');
  const key = await linkKey(password, bytes.slice(0, 16));
  const data = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.slice(16, 28) },
    key,
    bytes.slice(28)
  );
  return validateLinks(JSON.parse(decode(new Uint8Array(data))));
}

/** Encode only the selected form. Other tabs can retain drafts without leaking fields. */
export function payload(kind: Kind, fields: Fields, links: Destination[] = []) {
  const get = (key: string) => fields[key]?.trim() || '';
  const query = (...keys: string[]) =>
    keys
      .filter((key) => get(key))
      .map((key) => key + '=' + encodeURIComponent(fields[key]))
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
      if (/[\r\n]/.test(fields.subject || '')) throw Error('Use a single line for the subject.');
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
      if (!['WPA', 'WEP', 'nopass'].includes(security)) throw Error('Invalid network security.');
      if (!fields.ssid) throw Error('Enter the network name.');
      if (security !== 'nopass' && !fields.password) throw Error('Enter the Wi-Fi password.');
      return (
        'WIFI:T:' +
        security +
        ';S:' +
        escapeWifi(fields.ssid) +
        ';' +
        (security === 'nopass' ? '' : 'P:' + escapeWifi(fields.password) + ';') +
        (get('hidden') === 'true' ? 'H:true;' : '') +
        ';'
      );
    }
    case 'Social': {
      const network = (get('network') || 'Instagram') as keyof typeof networks;
      if (!Object.hasOwn(networks, network)) throw Error('Choose a social network.');
      const handle = get('handle');
      if (/^@?\.{1,2}$/.test(handle)) throw Error('Enter a username.');
      if (/^https?:\/\//i.test(handle)) return website(handle);
      if (network === 'WhatsApp') return networks.WhatsApp + telephone(handle).replace(/^\+/, '');
      if (!/^@?[\p{L}\p{N}._-]+$/u.test(handle))
        throw Error('Enter a username or full profile link.');
      return networks[network] + encodeURIComponent(handle.replace(/^@/, ''));
    }
    case 'Multi-link': {
      if (fields.protect) throw Error('Password protection required.');
      const bytes = utf8.encode(JSON.stringify(validateLinks(links)));
      return 'v1-' + encodeBytes(bytes);
    }
    case 'Location':
      if (!get('place')) throw Error('Enter a place or address.');
      return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(get('place'));
  }
}

// Rebuild actions from a known set of fields on both sides of an online code.
// Never use a decrypted string directly as a URL, HTML, or contact file.
const keys: Record<Kind, string[]> = {
  Link: ['url'],
  Text: ['text'],
  Phone: ['phone'],
  SMS: ['phone', 'body'],
  Email: ['email', 'subject', 'body'],
  Contact: ['first', 'last', 'company', 'phone', 'email', 'url'],
  'Wi-Fi': ['ssid', 'security', 'password', 'hidden'],
  Social: ['network', 'handle'],
  Location: ['place'],
  'Multi-link': []
};

export function onlineContent(kind: Kind, input: Fields, destinations: Destination[]) {
  if (!Object.hasOwn(keys, kind) || !input || typeof input !== 'object')
    throw Error('Invalid QR code.');
  const fields: Fields = {};
  for (const key of keys[kind]) {
    if (kind === 'Wi-Fi' && fields.security?.trim() === 'nopass' && key === 'password') continue;
    if (Object.hasOwn(input, key)) {
      if (typeof input[key] !== 'string') throw Error('Invalid QR data.');
      fields[key] = input[key];
    }
  }
  const links = kind === 'Multi-link' ? validateLinks(destinations) : [];
  const value = kind === 'Multi-link' ? '' : payload(kind, fields);
  if (['Link', 'Location', 'Social'].includes(kind) && !website(value).startsWith('https://'))
    throw Error('Secure codes require an HTTPS destination.');
  if (kind === 'Contact' && fields.url && !website(fields.url).startsWith('https://'))
    throw Error('Use an HTTPS contact website.');
  return { kind, fields, links, value };
}

// Both clients must measure the serialized UTF-8 payload, including JSON
// escapes and field names, before attempting to issue an online code.
export const maxOnlineBytes = 12260;
export function serializeOnline(kind: Kind, input: Fields, destinations: Destination[]) {
  const { fields, links } = onlineContent(kind, input, destinations);
  const message = JSON.stringify({ kind, fields, links });
  if (utf8.encode(message).length > maxOnlineBytes) throw Error('Shorten your QR content.');
  return message;
}

export function readContent(message: string) {
  const { kind, fields, links } = JSON.parse(message);
  if (typeof kind !== 'string' || !Object.hasOwn(keys, kind)) throw Error('Invalid QR type.');
  return onlineContent(kind as Kind, fields, links);
}
