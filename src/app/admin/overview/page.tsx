import { backend } from '@/lib/backend';
import { PortfolioDashboard } from '@/features/overview/components/portfolio-dashboard';
import type { DashboardReport } from '../../../../server/src/services/dashboard';

export const metadata = { title: 'Dashboard overview' };

export default async function OverviewPage() {
  const report = await backend<DashboardReport>('/admin/tools/dashboard');
  return <PortfolioDashboard initial={report} />;
}
