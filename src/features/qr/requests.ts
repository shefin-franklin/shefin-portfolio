import { fetchResponse, readJson, responseError } from '@/lib/http';
import { credentialsFor, seal, unseal } from './secure';

export type Status = { locked: boolean; remaining: number | null; expires: string | null };
export type Issued = Status & { id: string; url: string; paused: boolean };
export type Member = { id: string; name: string };
export type RecordSummary = Omit<Issued, 'url'> & { label: string; created: string; opens: number };

export async function session(signal?: AbortSignal) {
  const response = await fetchResponse('/api/qr/session', { cache: 'no-store', signal });
  if (response.status === 401) return null;
  if (!response.ok) throw await responseError(response);
  const result = await readJson<Member | null>(response);
  if (result !== null && (!/^[a-f0-9]{64}$/.test(result?.id) || typeof result?.name !== 'string'))
    throw Error('Unable to verify account.');
  return result;
}

async function post(action: string, body: object) {
  const response = await fetchResponse('/api/qr/' + action, {
    method: 'POST',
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

export async function status(id: string) {
  return readJson<Status>(await post('status', { id }));
}

export async function openCode(id: string, secret: string, password: string) {
  const { key, proof } = await credentialsFor(secret, password);
  const response = await post('open', { id, proof });
  const { ciphertext, expires } = await readJson<{ ciphertext: string; expires: string | null }>(
    response
  );
  return { message: await unseal(ciphertext, key), expires };
}

export const revoke = ({ id }: { id: string }) => post('revoke', { id });
export const pause = (id: string, paused: boolean) => post('pause', { id, paused });
export const library = async (member: string, page: number) =>
  readJson<{ items: RecordSummary[]; more: boolean }>(await post('mine', { member, page }));
