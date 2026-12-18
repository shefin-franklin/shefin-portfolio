'use client';

import { reportError } from '@/lib/client-monitoring';
import { useRouter } from 'next/navigation';
import { useEffect, useTransition } from 'react';
import { ErrorState } from '@/components/status-states';

// Errors outside the dashboard (landing, auth). global-error.tsx covers the root layout itself.
export default function RootError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [retrying, startTransition] = useTransition();
  useEffect(() => {
    reportError(error);
  }, [error]);

  return (
    <main className='flex min-h-dvh items-center justify-center p-6'>
      <ErrorState
        digest={error.digest}
        retrying={retrying}
        onRetry={() =>
          startTransition(() => {
            router.refresh();
            reset();
          })
        }
      />
    </main>
  );
}
