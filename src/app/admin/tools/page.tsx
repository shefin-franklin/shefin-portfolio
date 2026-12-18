import { redirect } from 'next/navigation';
import { getApplications } from '@/lib/backend';
import { SiteTools } from '@/features/site-tools/dashboard';

export default async function ToolsPage() {
  if ((await getApplications()).current.id !== 'portfolio') redirect('/admin/overview');
  return <SiteTools />;
}
