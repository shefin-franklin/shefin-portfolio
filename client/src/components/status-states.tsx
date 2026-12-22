'use client';

import { useCopy } from '@/hooks/use-screen-copy';
import Link from 'next/link';
import { GoBackButton } from '@/components/go-back-button';
import { Icons } from '@/components/icons';
import { StatusPage } from '@/components/status-page';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// The copy and actions for each full-page state, shared by the route files
// (not-found.tsx, error.tsx, maintenance), access fallbacks and the Elements showcase.

const homeLink = (
  <Link href='/' className={cn(buttonVariants())}>
    Back to portfolio
  </Link>
);

export function NotFoundState({
  title = 'Page not found',
  description = 'The page you’re looking for doesn’t exist or has moved. Check the address, or head back to the portfolio.',
  className
}: {
  title?: string;
  description?: string;
  className?: string;
}) {
  const copy = useCopy('missing');
  return (
    <StatusPage
      className={className}
      code='404'
      title={copy.title || title}
      description={copy.description || description}
      actions={
        <>
          <GoBackButton />
          {homeLink}
        </>
      }
    />
  );
}

export function ErrorState({
  digest,
  onRetry,
  retrying = false,
  className
}: {
  /** Next's server error digest: matches the server log entry, safe to show users */
  digest?: string;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}) {
  const copy = useCopy('error');
  return (
    <StatusPage
      className={className}
      code='500'
      title={copy.title || 'Something went wrong'}
      description={
        copy.description ||
        'An unexpected error stopped this page from loading. Try again, and if it keeps happening, contact support.'
      }
      actions={
        <>
          {onRetry && (
            <Button onClick={onRetry} disabled={retrying}>
              {retrying && <Icons.spinner className='animate-spin' />}
              {retrying ? 'Retrying…' : 'Try again'}
            </Button>
          )}
          <Link href='/' className={cn(buttonVariants({ variant: 'outline' }))}>
            Back to portfolio
          </Link>
        </>
      }
      footer={
        digest && (
          <p className='text-muted-foreground text-xs'>
            Error ID: <span className='font-mono'>{digest}</span>
          </p>
        )
      }
    />
  );
}

export function ForbiddenState({ className }: { className?: string }) {
  return (
    <StatusPage
      className={className}
      code='403'
      title='Access restricted'
      description='You don’t have permission to view this page. Ask a workspace admin to grant you access.'
      actions={
        <>
          <GoBackButton />
          {homeLink}
        </>
      }
    />
  );
}

export function MaintenanceState({ className }: { className?: string }) {
  const copy = useCopy('maintenance');
  return (
    <StatusPage
      className={className}
      icon={<Icons.settings />}
      title={copy.title || 'Back soon'}
      description={
        copy.description ||
        'This portfolio is temporarily offline for maintenance. This page will reopen automatically.'
      }
      actions={
        <Button variant='outline' onClick={() => window.location.reload()}>
          Check again
        </Button>
      }
      footer={
        <p role='status' className='text-muted-foreground text-xs inline-flex items-center gap-2'>
          <span className='size-2 rounded-full bg-primary motion-safe:animate-pulse' /> Waiting for
          updates
        </p>
      }
    />
  );
}
