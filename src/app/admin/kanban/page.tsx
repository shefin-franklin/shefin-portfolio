import { backend } from '@/lib/backend';
import { DashboardState } from '@/components/layout/dashboard-state';
import KanbanViewPage from '@/features/kanban/components/kanban-view-page';

export const metadata = {
  title: 'Dashboard : Kanban view'
};

export default async function page() {
  const saved = await backend<Record<string, unknown> | null>('/state/kanban');
  return (
    <>
      <DashboardState board={saved} />
      <KanbanViewPage />
    </>
  );
}
