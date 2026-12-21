// Scan URLs and API keys are bearer credentials. Drop events that include them, including
// nested request URLs, navigation breadcrumbs and integration-specific spans.
export function excludeQrLinks<T extends object>(event: T): T | null {
  try {
    return /qr_[a-f0-9]{64}|(?:\/|%2f)api(?:\/|%2f)(?:v1(?:\/|%2f)qr|qr(?:(?:\/|%2f)keys|(?:\/|%2f)?(?:\?|%3f)))|(?:\/|%2f)qr(?:\/|%2f)(?:open|links)(?:\/|%2f)/i.test(
      JSON.stringify(event)
    )
      ? null
      : event;
  } catch {
    return null;
  }
}
