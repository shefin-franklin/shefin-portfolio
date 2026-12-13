// Shared by Next.js rewrites, route protection and server-side data fetching.
const remote = process.env.API_ORIGIN?.trim().replace(/\/$/, '');
if (remote && (!remote.startsWith('https://') || new URL(remote).origin !== remote)) {
  throw new Error('API_ORIGIN must be an HTTPS origin without a path or trailing slash');
}
export const apiOrigin = remote || 'http://127.0.0.1:' + (process.env.API_PORT || 4000);
