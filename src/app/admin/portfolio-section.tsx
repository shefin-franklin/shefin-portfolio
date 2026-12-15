import { redirect } from 'next/navigation';
import { backend, getApplications } from '@/lib/backend';
import type { WorkingCopy } from '../../../server/src/workflow';
import type { Section } from '@/features/portfolio/entries';
import { EntryManager } from '@/features/portfolio/admin/entry-manager';

export async function PortfolioSection({ section }: { section: Section }) {
  if ((await getApplications()).current.id !== 'portfolio') redirect('/admin/overview');
  const [site, account] = await Promise.all([
    backend<WorkingCopy>('/admin/portfolio'),
    backend<{ email: string }>('/auth/me')
  ]);
  return (
    <EntryManager
      key={section + ':' + account.email}
      owner={account.email}
      section={section}
      initial={site}
    />
  );
}
