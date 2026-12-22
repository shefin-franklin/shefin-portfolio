import { monitoringEnabled, tracesSampleRate } from './monitoring-config';
import { excludeQrLinks, redactQrSpan } from './monitoring-privacy';

// Do not include the browser SDK in the initial bundle for unconfigured sites.
const monitoring = monitoringEnabled
  ? import('@sentry/nextjs')
      .then((sdk) => {
        sdk.init({
          beforeSend: excludeQrLinks,
          beforeSendSpan: redactQrSpan,
          dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
          tracesSampleRate,
          debug: false
        });
        return sdk;
      })
      .catch(() => null)
  : null;

export function reportError(error: Error) {
  void monitoring?.then((sdk) => sdk?.captureException(error));
}

export function reportTransition(href: string, navigationType: string) {
  void monitoring?.then((sdk) => sdk?.captureRouterTransitionStart(href, navigationType));
}
