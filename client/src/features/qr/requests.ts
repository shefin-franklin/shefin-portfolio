import type { LibraryOptions } from '#shared/tool-library';
import { fetchResponse, readJson, responseError } from '@/lib/http';
import { credentialsFor, seal, unseal } from '#shared/qr-secure';

export type Status = { locked: boolean; remaining: number | null; expires: string | null };
export type Issued = Status & { id: string; url: string; paused: boolean };
export type RecordSummary = Omit<Issued, 'url'> & { label: string; created: string; opens: number };

async function post(action: string, body: object, signal?: AbortSignal) {
  const response = await fetchResponse('/api/qr/' + action, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    credentials: action === 'open' || action === 'status' ? 'omit' : 'same-origin',
    referrerPolicy: 'no-referrer',
    cache: 'no-store'
  });
  if (!response.ok) throw await responseError(response);
  return response;
}

export async function issue(
  member: string,
  label: string,
  origin: string,
  message: string,
  password: string,
  limit: number | null,
  expires: string | null
): Promise<Issued> {
  const { secret, proof, ciphertext } = await seal(message, password);
  const locked = !!password;
  const response = await post('create', {
    member,
    label,
    proof,
    ciphertext,
    locked,
    limit,
    expires
  });
  const { id } = await readJson<{ id: string }>(response);
  if (!/^[a-f0-9]{32}$/.test(id)) throw Error('Unable to confirm creation. Check My codes.');
  return {
    id,
    paused: false,
    url: origin + '/qr/open/' + id + '-' + secret,
    locked,
    remaining: limit,
    expires
  };
}

export async function status(id: string, signal?: AbortSignal) {
  return readJson<Status>(await post('status', { id }, signal));
}

export async function openCode(id: string, secret: string, password: string, signal: AbortSignal) {
  const { key, proof } = await credentialsFor(secret, password);
  signal.throwIfAborted();
  const response = await post('open', { id, proof }, signal);
  const { ciphertext, expires } = await readJson<{ ciphertext: string; expires: string | null }>(
    response
  );
  return { message: await unseal(ciphertext, key), expires };
}

export const revoke = ({ id }: { id: string }) => post('revoke', { id });
export const pause = (id: string, paused: boolean) => post('pause', { id, paused });
export const renameCode = (member: string, id: string, previous: string, label: string) =>
  post('label', { member, id, previous, label });
export const library = async (
  member: string,
  page: number,
  options: LibraryOptions,
  signal: AbortSignal
) =>
  readJson<{ items: RecordSummary[]; more: boolean }>(
    await post('mine', { member, page, ...options }, signal)
  );
