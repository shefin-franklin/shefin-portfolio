import { backend } from '@/lib/backend';
import { DashboardState } from '@/components/layout/dashboard-state';
import ChatViewPage from '@/features/chat/components/chat-view-page';

export const metadata = {
  title: 'Chat demo'
};

export default async function Page() {
  const saved = await backend<Record<string, unknown> | null>('/state/chat');
  return (
    <>
      <DashboardState chat={saved} />
      <p className='text-muted-foreground border-b px-5 py-3 text-sm'>
        Demo chat uses automated replies. Messages stay in this workspace.
      </p>
      <ChatViewPage />
    </>
  );
}
