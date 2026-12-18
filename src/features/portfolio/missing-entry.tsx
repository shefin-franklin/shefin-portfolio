import { NotFoundState } from '@/components/status-states';
import { LivePortfolio } from './live-portfolio';

// An unpublished entry can be restored while the visitor still has its URL open.
// Next renders this boundary even for valid URLs. Start its read only on mount.
export default function MissingEntry() {
  return (
    <main className='flex min-h-dvh items-center justify-center p-6'>
      <LivePortfolio missing revision={null} />
      <NotFoundState />
    </main>
  );
}
