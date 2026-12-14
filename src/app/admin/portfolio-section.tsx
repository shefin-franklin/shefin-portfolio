import { redirect } from 'next/navigation';
import { backend, getApplications } from '@/lib/backend';
import type { Portfolio } from '../../../server/src/portfolio-schema';
import type { Section } from '@/features/portfolio/entries';
import { EntryManager } from '@/features/portfolio/admin/entry-manager';

export async function PortfolioSection({ section }: { section: Section }) {
  if ((await getApplications()).current.id !== 'portfolio') redirect('/admin/overview');
  const site = await backend<Portfolio>('/admin/portfolio');
  return <EntryManager key={section} section={section} initial={site} />;
}
