// Browser requests use the same-origin Express API.
import { apiClient, toSearchParams } from '@/lib/api-client';
import type { UserFilters, UsersResponse, UserMutationPayload } from './types';

export async function getUsers(filters: UserFilters): Promise<UsersResponse> {
  return apiClient<UsersResponse>(`/users?${toSearchParams(filters)}`);
}

export async function createUser(data: UserMutationPayload) {
  return apiClient('/users', { method: 'POST', body: JSON.stringify(data) });
}

export async function updateUser(id: number, data: UserMutationPayload) {
  return apiClient(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) });
}

export async function deleteUser(id: number) {
  return apiClient(`/users/${id}`, { method: 'DELETE' });
}
