import { cache } from 'react';
import { apiOrigin } from '@/lib/api-origin';
import { fetchResponse, readJson, responseError } from '@/lib/http';
import { handlePattern, type PublishedBio } from '#shared/bio';

// Share the filtered snapshot between metadata and markup only for this request.
export const getBio = cache(async (handle: string) => {
  if (!handlePattern.test(handle)) return null;
  const response = await fetchResponse(
    apiOrigin + '/api/bio/page/' + handle,
    { cache: 'no-store' },
    4000
  );
  if (response.status === 404) return null;
  if (!response.ok) throw await responseError(response);
  return readJson<PublishedBio>(response);
});
