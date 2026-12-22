import { monitoringEnabled, tracesSampleRate } from './lib/monitoring-config';
import { excludeQrLinks, redactQrSpan } from './lib/monitoring-privacy';

type CaptureRequestError = typeof import('@sentry/nextjs').captureRequestError;
let capture: CaptureRequestError | undefined;

export async function register() {
  if (!monitoringEnabled) return;
  const sdk = await import('@sentry/nextjs');
  sdk.init({
    beforeSend: excludeQrLinks,
    beforeSendSpan: redactQrSpan,
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    spotlight: process.env.NODE_ENV === 'development',
    tracesSampleRate
  });
  capture = sdk.captureRequestError;
}

export const onRequestError: CaptureRequestError = (...args) => capture?.(...args);
