import { backend, getApplications } from '@/lib/backend';
import PageContainer from '@/components/layout/page-container';
import { AccountManager, type AccountList } from './manager';

export default async function Authentication({
  searchParams
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 254) : '';
  const page = Math.max(1, Math.min(100000, parseInt(params.page ?? '1', 10) || 1));
  const { current } = await getApplications();
  const result = await backend<AccountList>(
    '/admin/accounts?' + new URLSearchParams({ q, page: String(page) })
  );
  return (
    <PageContainer
      pageTitle='Authentication'
      pageDescription={'Manage sign-in access for ' + current.name}
    >
      <AccountManager key={current.id + page + q} current={current} q={q} page={page} {...result} />
    </PageContainer>
  );
}
