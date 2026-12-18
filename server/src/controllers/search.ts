import type { RequestHandler } from 'express';
import type { Portfolio } from '../portfolio-schema.ts';
import { importPKCS8, SignJWT } from 'jose';
import { z } from 'zod';
import { origin } from '../config/env.ts';
import { loadPublished } from '../services/portfolio-store.ts';

const base = origin || 'https://www.shefin.dev';
const credentials = () => !!(process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY);
function profileUrls(site: Portfolio) {
  return [site.github, site.linkedin, site.contactUrl, ...site.socialLinks.map(({ url }) => url)];
}
// Only contact explicitly trusted HTTPS origins and never follow redirects.
function checkable(url: URL) {
  return (
    !url.username &&
    !url.password &&
    ['https://github.com', 'https://www.linkedin.com'].includes(url.origin)
  );
}
export const checkLink: RequestHandler = async (req, res) => {
  const { link } = z.object({ link: z.url().max(2048) }).parse(req.body);
  const url = new URL(link);
  const site = await loadPublished();
  const links = [
    ...profileUrls(site),
    ...site.blog.flatMap((e) => [e.url, e.demo]),
    ...site.projects.flatMap((e) => [e.url, e.demo])
  ];
  if (!checkable(url) || !links.includes(link))
    return res.status(400).json({ error: 'Open this destination manually.' });
  try {
    const { status } = await fetch(url, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(6000)
    });
    res.json({
      result:
        status === 404 || status === 410
          ? 'Broken · ' + status
          : status >= 200 && status < 300
            ? 'Found'
            : status >= 300 && status < 400
              ? 'Redirect'
              : 'Check manually · ' + status
    });
  } catch {
    res.json({ result: 'Check manually' });
  }
};
export const searchReport: RequestHandler = async (_req, res) => {
  const site = await loadPublished();
  const rows = [
    {
      path: '/',
      title: site.name + ' | Portfolio',
      description: site.bio,
      links: profileUrls(site)
    },
    ...(['blog', 'projects'] as const).flatMap((section) => [
      {
        path: '/' + section,
        title: (section === 'blog' ? 'Blog' : 'Projects') + ' | ' + site.name,
        description:
          section === 'blog'
            ? 'Writing by ' + site.name + ' on interface design, publishing and building web apps.'
            : 'Explore projects by ' + site.name + ' with implementation notes and source code.',
        links: []
      },
      ...site[section].map((entry) => ({
        path: '/' + section + '/' + entry.slug,
        title: entry.title + ' | ' + site.name,
        description: entry.summary,
        links: [entry.url, entry.demo || '']
      }))
    ])
  ];
  const paths = new Set([...rows.map((row) => row.path), '/privacy-policy', '/terms-of-service']);
  const links = [
    ...new Set(rows.flatMap((row) => row.links).filter((url) => url.startsWith('http')))
  ];
  const checks = links.map((link) => {
    const url = new URL(link);
    const local = url.origin === base;
    return {
      link,
      canCheck: !local && checkable(url),
      result: local
        ? paths.has(url.pathname.replace(/\/$/, '') || '/')
          ? 'Found'
          : 'Check destination'
        : 'External'
    };
  });
  res.json({ rows, checks, base, configured: credentials(), maintenance: site.maintenance });
};
// Accept only portfolio paths. Neither inspection nor link checking fetches arbitrary submitted hosts.
export const inspect: RequestHandler = async (req, res) => {
  const { path } = z
    .object({ path: z.string().regex(/^\/(?:(blog|projects)(\/[a-z0-9-]{1,100})?)?$/) })
    .parse(req.body);
  if (!credentials())
    return res.status(503).json({ error: 'Connect Search Console on the API server first.' });
  try {
    const audience = 'https://oauth2.googleapis.com/token';
    const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/webmasters.readonly' })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer(process.env.GOOGLE_CLIENT_EMAIL!)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(await importPKCS8(process.env.GOOGLE_PRIVATE_KEY!.replaceAll('\\n', '\n'), 'RS256'));
    const response = await fetch(audience, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: jwt
      }),
      signal: AbortSignal.timeout(5000)
    });
    const token = (await response.json()).access_token;
    if (!token) throw Error();
    const status = await fetch(
      'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',
      {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inspectionUrl: base + path,
          siteUrl: process.env.GOOGLE_SITE_PROPERTY || base + '/'
        }),
        signal: AbortSignal.timeout(8000)
      }
    );
    const result = (await status.json()).inspectionResult?.indexStatusResult;
    if (!result) throw Error();
    res.json({ result: result.coverageState || result.verdict || 'Unknown' });
  } catch {
    res.status(502).json({ error: 'Check Search Console property access and API credentials.' });
  }
};
