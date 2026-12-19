import 'server-only';
import { apiOrigin } from '@/lib/api-origin';
import { fetchResponse, readJson } from '@/lib/http';
import { normalizeDestination, shortSlug } from '../../../server/src/shared/short-links';

// Resolve only a validated slug through our own API. Never contact the target
// server for a preview or forward the visitor's cookies or query parameters.
export async function resolveShortLink(
  slug: string,
  origin: string,
  claim: boolean,
  reviewed?: string | null
) {
  if (!shortSlug.test(slug)) return { status: 404 };
  if (reviewed != null && !/^[1-9]\d{0,14}$/.test(reviewed)) return { status: 409 };
  try {
    const res = await fetchResponse(
      apiOrigin +
        '/api/short-links/' +
        (claim ? 'go/' : 'preview/') +
        slug +
        (reviewed ? '?version=' + reviewed : ''),
      { cache: 'no-store' },
      7000
    );
    if (!res.ok) return { status: res.status };
    const { destination, version, redirect } = await readJson<{
      destination: string;
      version: number;
      redirect?: 'countdown' | 'confirm';
    }>(res);
    const url = normalizeDestination(destination, origin);
    if (url && Number.isSafeInteger(version) && version > 0)
      return { status: 200, url, version, redirect };
  } catch {
    // Never replay a failed claim. The server may have counted it already.
  }
  return { status: 503 };
}
