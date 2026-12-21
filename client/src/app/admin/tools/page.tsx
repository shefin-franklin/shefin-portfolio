import { requirePortfolio } from '@/lib/backend';
import { SiteTools } from '@/features/site-tools/dashboard';

export default async function ToolsPage() {
  await requirePortfolio();
  return <SiteTools />;
}
