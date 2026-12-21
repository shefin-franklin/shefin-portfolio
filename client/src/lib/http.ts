// Shared by browser actions, server components and the route guard.
// A dropped write might already have committed. Never replay it automatically.
export class RequestError extends Error {
  readonly status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
    this.name = 'RequestError';
  }
}

export async function fetchResponse(url: string, options: RequestInit = {}, timeoutMs = 12000) {
  const deadline = AbortSignal.timeout(timeoutMs);
  const signal = options.signal ? AbortSignal.any([options.signal, deadline]) : deadline;
  const writing = !['GET', 'HEAD'].includes(options.method?.toUpperCase() ?? 'GET');
  try {
    const response = await fetch(url, { ...options, signal });
    // A proxy can return a sign-in page or gateway HTML with a successful status.
    if (
      response.ok &&
      response.status !== 204 &&
      !response.headers.get('content-type')?.toLowerCase().includes('application/json')
    ) {
      void response.body?.cancel().catch(() => {});
      throw new RequestError(
        'Unexpected server response. ' +
          (writing ? 'Check whether your changes were saved before retrying.' : 'Please try again.')
      );
    }
    return response;
  } catch (error) {
    if (options.signal?.aborted || error instanceof RequestError) throw error;
    const reason = deadline.aborted ? 'The request timed out.' : 'Could not connect to the server.';
    throw new RequestError(
      reason +
        (writing ? ' Check whether your changes were saved before retrying.' : ' Please try again.')
    );
  }
}

export async function readJson<T>(response: Response): Promise<T> {
  try {
    return await response.json();
  } catch {
    throw new RequestError(
      'The server response was incomplete. Refresh to check the latest data.',
      response.status
    );
  }
}

export function requestMessage(error: unknown, fallback: string) {
  return error instanceof RequestError ? error.message : fallback;
}

export async function responseError(res: Response, fallback?: string) {
  const problem = await res.json().catch(() => null);
  const message =
    typeof problem?.error === 'string' && problem.error.trim()
      ? problem.error
      : (fallback ??
        (res.status === 401
          ? 'Session expired. Sign in again.'
          : res.status === 403
            ? 'You do not have permission to do that.'
            : res.status === 429
              ? 'Too many requests. Please wait before trying again.'
              : res.status >= 500
                ? 'Service temporarily unavailable. Please try again shortly.'
                : 'Request failed (' + res.status + ').'));
  const id = res.status >= 500 && res.headers.get('X-Request-Id');
  return new RequestError(id ? message + ' Reference ' + id : message, res.status);
}

// Only background reads are retried. Keep the absolute deadline across tab
// visibility changes so refocusing never skips a server-requested cooldown.
export function retryDeadline(response: Response, now = Date.now()) {
  if (response.status !== 429 && response.status !== 503) return 0;
  const value = response.headers.get('Retry-After')?.trim();
  if (!value) return 0;
  const until = /^\d+$/.test(value) ? now + Number(value) * 1000 : Date.parse(value);
  return Number.isFinite(until) && until > now ? Math.min(until, now + 2147483647) : 0;
}
