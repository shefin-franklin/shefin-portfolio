import type { Artwork } from '#shared/profile-art';
import { fetchResponse, readJson, responseError } from '@/lib/http';

export type Profile = Artwork & {
  member: string;
  canDelete: boolean;
  providers?: string[];
  socialOnly?: boolean;
  revision: string;
  name: string;
  email: string;
  verified: boolean;
  newsletter: boolean;
  createdAt?: string;
  teamRole: string;
  admin: boolean;
  bio: string;
  website: string;
};
export type DeviceList = {
  enabled: boolean;
  configured: boolean;
  recoveryRemaining: number;
  socialOnly: boolean;
  sessions: { id: string; device?: string; current: boolean; started?: string; expires: string }[];
};
export async function accountRequest<T>(
  url: string,
  method = 'GET',
  body?: object,
  signal?: AbortSignal
) {
  const response = await fetchResponse(url, {
    cache: 'no-store',
    signal,
    method,
    ...(method !== 'GET' && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {})
    })
  });
  if (!response.ok) throw await responseError(response);
  return readJson<T>(response);
}
