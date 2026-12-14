import { headers } from 'next/headers';

export async function siteOrigin() {
  const configured = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_ORIGIN;
  if (configured) return new URL(configured).origin;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL)
    return 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const host = (await headers()).get('host') ?? 'localhost:3000';
  if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) throw Error('Invalid site host');
  return (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? 'http://' : 'https://') + host;
}
