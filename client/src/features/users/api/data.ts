import { backend } from '@/lib/backend';
import { toSearchParams } from '@/lib/api-client';
import type { UserFilters, UsersResponse } from './types';

export async function getUsers(filters: UserFilters): Promise<UsersResponse> {
  return backend<UsersResponse>(`/users?${toSearchParams(filters)}`);
}
