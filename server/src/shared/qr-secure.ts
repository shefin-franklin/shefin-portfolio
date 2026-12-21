import { maxOnlineBytes } from './qr-payload.ts';

// Treat the scan URL as a bearer credential. A separate proof lets the API
// enforce limits without storing the URL secret or the password.
const utf8 = new TextEncoder();
const hex = (data: ArrayBuffer) =>
  Array.from(new Uint8Array(data), (byte) => byte.toString(16).padStart(2, '0')).join('');
const base64 = (data: Uint8Array) =>
  btoa(String.fromCharCode(...data))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
const bytes = (value: string) =>
  Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), (char) =>
    char.charCodeAt(0)
  );

export function splitToken(token: string) {
  if (!/^[a-f0-9]{32}-[\w-]{43}$/.test(token)) return null;
  const secret = token.slice(33);
  if (base64(bytes(secret)) !== secret) return null;
  return { id: token.slice(0, 32), secret };
}

export async function credentialsFor(secret: string, password: string) {
  if (!globalThis.crypto?.subtle) throw Error('Secure QR codes require HTTPS.');
  const salt = bytes(secret);
  // Passwordless codes already have a random 256-bit secret. Split the
  // derived material into independent encryption and proof bytes.
  let bits: ArrayBuffer;
  if (password) {
    const source = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, [
      'deriveBits'
    ]);
    bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
      source,
      512
    );
  } else {
    bits = await crypto.subtle.digest('SHA-512', salt);
  }
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, [
    'encrypt',
    'decrypt'
  ]);
  return { key, proof: hex(bits.slice(32)) };
}

export async function seal(message: string, password: string) {
  if (password && (password.trim().length < 12 || password.length > 256))
    throw Error('Use 12 to 256 characters for the password.');
  const plain = utf8.encode(message);
  if (plain.length > maxOnlineBytes) throw Error('Shorten your QR content.');
  const secret = base64(crypto.getRandomValues(new Uint8Array(32)));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const { key, proof } = await credentialsFor(secret, password);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
  return {
    secret,
    proof,
    ciphertext: base64(new Uint8Array([...iv, ...new Uint8Array(encrypted)]))
  };
}

export async function unseal(ciphertext: string, key: CryptoKey) {
  const data = bytes(ciphertext);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: data.slice(0, 12) },
    key,
    data.slice(12)
  );
  return new TextDecoder('utf-8', { fatal: true }).decode(plain);
}
