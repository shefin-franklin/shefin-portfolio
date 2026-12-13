import { redirect } from 'next/navigation';
import { backend, getApplications } from '@/lib/backend';
import type { Portfolio } from '../../../server/src/portfolio-schema';
import { PortfolioEditor } from './portfolio-editor';

export const metadata = { title: 'Edit portfolio' };
export default async function Admin() {
  if ((await getApplications()).current.id !== 'portfolio') redirect('/admin/overview');
  const site = await backend<Portfolio>('/admin/portfolio');
  return <PortfolioEditor initial={site} />;
}
