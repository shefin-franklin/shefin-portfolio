import { PortfolioSection } from '@/features/portfolio/admin/portfolio-section';

export const metadata = { title: 'Manage projects' };
export default function Page() {
  return <PortfolioSection section='projects' />;
}
