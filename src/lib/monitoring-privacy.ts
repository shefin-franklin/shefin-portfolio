// Scan URLs are bearer credentials. Drop events that include them, including
// nested request URLs, navigation breadcrumbs and integration-specific spans.
export function excludeQrLinks<T extends object>(event: T): T | null {
  try {
    return /(?:\/|%2f)qr(?:\/|%2f)(?:open|links)(?:\/|%2f)/i.test(JSON.stringify(event))
      ? null
      : event;
  } catch {
    return null;
  }
}
