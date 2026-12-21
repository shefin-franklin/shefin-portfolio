import { redirect } from 'next/navigation';
import { backend, getApplications } from '@/lib/backend';
import PageContainer from '@/components/layout/page-container';
import type { AccountList } from '@/features/authentication/admin/actions';
import { AccountManager } from '@/features/authentication/admin/account-manager';

export default async function Authentication({
  searchParams
}: {
  searchParams: Promise<{
    q?: string;
    order?: string;
    page?: string;
    pageSize?: string;
    status?: string;
  }>;
}) {
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 254) : '';
  const status =
    typeof params.status === 'string' && ['active', 'pending', 'suspended'].includes(params.status)
      ? params.status
      : 'all';
  const page = Math.max(1, Math.min(100000, parseInt(params.page ?? '1', 10) || 1));
  const pageSize = [10, 20, 30, 40, 50].includes(Number(params.pageSize))
    ? Number(params.pageSize)
    : 10;
  const order = params.order === 'desc' ? 'desc' : 'asc';
  const query = new URLSearchParams({
    order,
    q,
    status,
    page: String(page),
    pageSize: String(pageSize)
  });
  const [{ current }, result] = await Promise.all([
    getApplications(),
    backend<AccountList>('/admin/accounts?' + query)
  ]);
  const last = Math.max(1, Math.ceil(result.total / pageSize));
  if (page > last) {
    query.set('page', String(last));
    redirect('/admin/authentication?' + query);
  }
  return (
    <PageContainer
      pageTitle='Authentication'
      pageDescription={
        current.id !== 'portfolio'
          ? 'Manage sign-in access for ' + current.name
          : result.canAssignRoles
            ? 'Manage users and admins. Only owners can assign admin access.'
            : 'Manage users. Only owners can change roles or manage admin accounts.'
      }
    >
      <AccountManager
        key={JSON.stringify([current.id, q, status])}
        status={status}
        order={order}
        current={current}
        q={q}
        page={page}
        pageSize={pageSize}
        {...result}
      />
    </PageContainer>
  );
}
