// Next inlines these public values when building the browser bundle.
export const monitoringEnabled =
  Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN?.trim()) &&
  process.env.NEXT_PUBLIC_SENTRY_DISABLED?.trim().toLowerCase() !== 'true';
export const tracesSampleRate = process.env.NODE_ENV === 'production' ? 0.1 : 1;
