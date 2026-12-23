import Link from 'next/link';
import type { ComponentProps } from 'react';

// Warm only the shared renderer on intent. The server still checks publication,
// maintenance and the latest content when the visitor follows the link.
function warmDetail() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (!connection?.saveData) void import('./detail').catch(() => {});
}

export function EntryLink({
  children,
  ...props
}: Pick<ComponentProps<typeof Link>, 'href' | 'className' | 'children'>) {
  return (
    <Link {...props} prefetch={false} onFocus={warmDetail} onPointerEnter={warmDetail}>
      {children}
    </Link>
  );
}
