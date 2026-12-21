import type { NodeOptions } from '@sentry/nextjs';

// Scan URLs and API keys are bearer credentials. Drop events that include them, including
// nested request URLs, navigation breadcrumbs and integration-specific spans.
export function excludeQrLinks<T extends object>(event: T): T | null {
  try {
    return /qr_[a-f0-9]{64}|(?:\/|%2f)api(?:\/|%2f)(?:v1(?:\/|%2f)qr|qr(?:(?:\/|%2f)keys|(?:\/|%2f)?(?:\?|%3f)))|(?:\/|%2f)qr(?:\/|%2f)(?:(?:open|links)(?:\/|%2f)|text(?:#|%23))/i.test(
      JSON.stringify(event)
    )
      ? null
      : event;
  } catch {
    return null;
  }
}

// Streamed spans cannot be dropped by returning null. Rebuild from the safe
// timing and trace fields so URLs in the name, attributes or links stay private.
export const redactQrSpan: NonNullable<NodeOptions['beforeSendSpan']> = (span) => {
  if (excludeQrLinks(span)) return span;
  const { trace_id, parent_span_id, span_id, start_timestamp, end_timestamp, status, is_segment } =
    span;
  return {
    trace_id,
    parent_span_id,
    span_id,
    start_timestamp,
    end_timestamp,
    status,
    is_segment,
    name: '[redacted]',
    attributes: {}
  };
};
