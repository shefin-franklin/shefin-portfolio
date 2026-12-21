import { backend, requirePortfolio } from '@/lib/backend';
import type { Portfolio } from '#shared/portfolio-schema';
import { PortfolioEditor } from '@/features/portfolio/admin/portfolio-editor';

export const metadata = { title: 'Edit portfolio' };
export default async function Admin() {
  await requirePortfolio();
  const site = await backend<Portfolio & { supportModel?: string | null }>('/admin/portfolio');
  return <PortfolioEditor initial={site} model={site.supportModel} />;
}
