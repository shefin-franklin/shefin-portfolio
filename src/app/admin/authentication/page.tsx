import { backend, getApplications } from '@/lib/backend';
import PageContainer from '@/components/layout/page-container';
import type { AccountList } from '@/features/authentication/actions';
import { AccountManager } from './manager';

export default async function Authentication({
  searchParams
}: {
  searchParams: Promise<{ q?: string; page?: string; status?: string }>;
}) {
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 254) : '';
  const status =
    typeof params.status === 'string' && ['active', 'pending', 'suspended'].includes(params.status)
      ? params.status
      : 'all';
  const page = Math.max(1, Math.min(100000, parseInt(params.page ?? '1', 10) || 1));
  const { current } = await getApplications();
  const result = await backend<AccountList>(
    '/admin/accounts?' + new URLSearchParams({ q, status, page: String(page) })
  );
  return (
    <PageContainer
      pageTitle='Authentication'
      pageDescription={'Manage sign-in access for ' + current.name}
    >
      <AccountManager
        key={JSON.stringify([current.id, page, q, status])}
        status={status}
        current={current}
        q={q}
        page={page}
        {...result}
      />
    </PageContainer>
  );
}
