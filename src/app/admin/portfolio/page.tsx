import { backend } from '@/lib/backend';
import type { Portfolio } from '../../../../server/src/portfolio-schema';
import { PortfolioEditor } from '../portfolio-editor';

export const metadata = { title: 'Edit portfolio' };
export default async function PortfolioPage() {
  const site = await backend<Portfolio>('/admin/portfolio');
  return <PortfolioEditor initial={site} />;
}
