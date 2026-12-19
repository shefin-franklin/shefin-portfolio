import { createHash } from 'node:crypto';
import { z } from 'zod';
import { origin } from '../config/env.ts';
import { email } from '../schemas/input.ts';

const providers = {
  google: {
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    exchange: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile'
  },
  github: {
    authorize: 'https://github.com/login/oauth/authorize',
    exchange: 'https://github.com/login/oauth/access_token',
    scope: 'read:user user:email'
  }
};
export type Provider = keyof typeof providers;
export function configuration(provider: unknown) {
  if (provider !== 'google' && provider !== 'github') return;
  const prefix = provider.toUpperCase();
  const id = process.env[prefix + '_CLIENT_ID']?.trim();
  const secret = process.env[prefix + '_CLIENT_SECRET']?.trim();
  if (!origin || !id || !secret) return;
  return {
    provider: provider as Provider,
    id,
    secret,
    callback: origin + '/api/auth/oauth/' + provider + '/callback',
    ...providers[provider]
  };
}
export const enabledProviders = () => Object.keys(providers).filter((key) => configuration(key));
type Config = NonNullable<ReturnType<typeof configuration>>;

export function authorization(config: Config, state: string, verifier: string) {
  const url = new URL(config.authorize);
  url.search = new URLSearchParams({
    client_id: config.id,
    redirect_uri: config.callback,
    response_type: 'code',
    scope: config.scope,
    state,
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url')
  }).toString();
  return url.href;
}

// All requests go to fixed provider URLs over TLS. The browser supplies only
// the authorization code. Never persist provider tokens or log response bodies.
async function json(url: string, signal: AbortSignal, options: RequestInit) {
  const res = await fetch(url, {
    ...options,
    signal,
    redirect: 'error',
    headers: { Accept: 'application/json', 'User-Agent': 'Shefin-Portfolio', ...options.headers }
  });
  if (!res.ok) throw Error('Provider unavailable');
  return res.json();
}
export async function identify(config: Config, code: string, verifier: string) {
  const signal = AbortSignal.timeout(10000);
  const { access_token } = z.object({ access_token: z.string().min(1) }).parse(
    await json(config.exchange, signal, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: config.id,
        client_secret: config.secret,
        redirect_uri: config.callback,
        code_verifier: verifier
      })
    })
  );
  const get = (url: string) =>
    json(url, signal, { headers: { Authorization: 'Bearer ' + access_token } });
  const name = z.string().nullish();
  if (config.provider === 'google') {
    const profile = z
      .object({ sub: z.string().min(1).max(255), email, email_verified: z.literal(true), name })
      .parse(await get('https://openidconnect.googleapis.com/v1/userinfo'));
    return { subject: profile.sub, email: profile.email, name: profile.name };
  }
  // GitHub's public profile email can be missing or different from the verified primary email.
  const [user, addresses] = await Promise.all([
    get('https://api.github.com/user'),
    get('https://api.github.com/user/emails')
  ]);
  const profile = z
    .object({ id: z.number().int().positive(), login: z.string(), name })
    .parse(user);
  const primary = z
    .array(z.object({ email: z.string(), verified: z.boolean(), primary: z.boolean() }))
    .parse(addresses)
    .find((item) => item.primary && item.verified);
  return {
    subject: String(profile.id),
    email: email.parse(primary?.email),
    name: profile.name || profile.login
  };
}
