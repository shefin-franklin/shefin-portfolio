import { NotFoundState } from '@/components/status-states';

// Unmatched URLs outside /admin (unknown /admin/* URLs render inside the shell,
// see app/admin/[...rest]).
export default function NotFound() {
  return (
    <main className='flex min-h-dvh items-center justify-center p-6'>
      <NotFoundState />
    </main>
  );
}
