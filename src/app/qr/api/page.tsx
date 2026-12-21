import Link from 'next/link';
import { Showcase } from '@/components/showcase/showcase';
import { buttonVariants } from '@/components/ui/button';
import { siteOrigin } from '@/lib/site-origin';
import s from './reference.module.css';

export const metadata = {
  title: 'QR Code REST API',
  description:
    'Generate PNG and SVG QR codes by API. Create, list, pause and revoke online codes with scan limits, passwords and expiry dates.',
  alternates: { canonical: '/qr/api' }
};

const routes = [
  ['GET', '/images?text=Hello', 'View a 512 px PNG of public text without a key.'],
  [
    'POST',
    '/images',
    'Download a PNG or SVG file. The content is embedded directly and anyone with the image can read it.'
  ],
  [
    'POST',
    '/codes',
    'Create an online code. Save the returned url and image data URI now. They are only returned once.'
  ],
  [
    'GET',
    '/codes?page=1',
    'List active and paused codes, newest first. Each page has up to ten items. Check more for the next page.'
  ],
  ['GET', '/codes/{id}', 'Check opens, remaining scans, expiry and status without using a scan.'],
  [
    'PATCH',
    '/codes/{id}',
    'Send {"paused":true} to pause or false to resume. Send a label to rename. Returns 204.'
  ],
  ['DELETE', '/codes/{id}', 'Permanently revoke a code. Returns 204.']
];

export default async function Reference() {
  const origin = await siteOrigin();
  const base = origin + '/api/v1/qr';
  const example = origin + '/api/qr?text=Hello%20world';
  const curl =
    'curl --fail --silent --show-error ' +
    base +
    '/images \\\n' +
    '  -H "Authorization: Bearer $QR_API_KEY" \\\n' +
    '  -H "Content-Type: application/json" \\\n' +
    '  -d \'{"content":{"type":"url","url":"https://www.shefin.dev"}}\' \\\n' +
    '  --output qr.png';
  const managed = {
    content: { type: 'text', text: 'Welcome to the workshop!' },
    label: 'Workshop',
    limit: 100,
    format: 'svg',
    design: { ink: '#15263d', paper: '#ffffff', pattern: 'Dots' }
  };
  return (
    <Showcase auth>
      <main className={s.reference}>
        <Link href='/qr' className='text-sm underline underline-offset-4'>
          Back to QR generator
        </Link>
        <h1>QR Code REST API</h1>
        <p>Generate images from your server or manage online QR codes in your account.</p>
        <div className='mt-5 flex flex-wrap gap-3'>
          <Link className={buttonVariants()} href='/auth/account?panel=security'>
            Manage API keys
          </Link>
          <a className={buttonVariants({ variant: 'outline' })} href={base + '/openapi.json'}>
            OpenAPI 3.1 JSON
          </a>
        </div>
        <h2>Quick text QR</h2>
        <p>Open this link to view a 512 × 512 PNG. No API key is required.</p>
        <a
          href={example}
          className='my-3 block break-all font-mono text-sm underline underline-offset-4'
        >
          {example}
        </a>
        <p>
          Use <code>?text=</code> or <code>?=</code> followed by URL-encoded text. In JavaScript,
          use <code>encodeURIComponent(text)</code>. Keep private details out of URLs because they
          can appear in logs and browser history.
        </p>
        <p>
          Each IP can request 30 images per minute. Each text value can contain up to 512 UTF-8
          bytes.
        </p>
        <h2>Generate a custom image</h2>
        <p>
          Under My account → Security → QR API keys, create an <strong>Images only</strong> key.
          Store it as <code>QR_API_KEY</code> on your server. Keep keys out of browser code, URLs
          and logs.
        </p>
        <pre>
          <code>{curl}</code>
        </pre>
        <p>
          Send JSON with a content type of url, text, contact, phone, sms, email, wifi, location or
          social. Choose png or svg and a size of 512, 1024 or 2048 pixels. The default is a 1024 px
          PNG.
        </p>
        <h2>Manage online codes</h2>
        <p>
          Use a <strong>Manage codes</strong> key for all /codes routes. This grants access to every
          online code in your library, including codes you created in the studio. Send the following
          JSON to <code>POST /codes</code> using the same headers.
        </p>
        <pre>
          <code>{JSON.stringify(managed, null, 2)}</code>
        </pre>
        <p>
          Add a scan limit from 1 to 1,000,000, a future UTC timestamp in <code>expires</code> or a
          12–256 character <code>password</code>. The multi-link type accepts 2–10 HTTPS links. The{' '}
          <a href={base + '/openapi.json'} className='underline'>
            OpenAPI schema
          </a>{' '}
          lists all content and design fields.
        </p>
        <h2>Endpoints</h2>
        <code className='break-all'>{base}</code>
        <dl>
          {routes.map(([method, path, description]) => (
            <div key={method + path}>
              <dt>
                <code>
                  {method} {path}
                </code>
              </dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>
        <h2>Limits and privacy</h2>
        <p>
          Each account can make 120 requests per minute, including up to 30 direct image requests
          and 20 online creations. JSON requests are limited to 160 KiB. For a 429 response, wait
          for the Retry-After interval. Use X-Request-Id to report a failed request.
        </p>
        <p>
          The API processes content and any password on the server over HTTPS. It encrypts online
          content before storage. For local generation and browser encryption, use the{' '}
          <Link href='/qr' className='underline'>
            QR studio
          </Link>
          .
        </p>
      </main>
    </Showcase>
  );
}
