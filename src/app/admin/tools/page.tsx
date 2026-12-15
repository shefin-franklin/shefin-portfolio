import { redirect } from 'next/navigation';
import { backend, getApplications } from '@/lib/backend';
import { SiteTools } from '@/features/site-tools/dashboard';

export default async function ToolsPage() {
  const { role } = await backend<{ role: string }>('/admin/team');
  if (!['Owner', 'Admin'].includes(role)) redirect('/admin/reviews');
  if ((await getApplications()).current.id !== 'portfolio') redirect('/admin/overview');
  return <SiteTools />;
}
