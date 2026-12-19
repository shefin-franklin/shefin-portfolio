import { fetchResponse, readJson, responseError } from '@/lib/http';
import { credentialsFor, seal, unseal } from './secure';

export type Status = { locked: boolean; remaining: number | null; expires: string | null };
export type Issued = Status & { id: string; owner: string; url: string };

async function post(action: string, body: object) {
  const response = await fetchResponse('/api/qr/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store'
  });
  if (!response.ok) throw await responseError(response);
  return response;
}

export async function issue(
  origin: string,
  message: string,
  password: string,
  limit: number | null,
  expires: string | null
): Promise<Issued> {
  const { secret, proof, ciphertext } = await seal(message, password);
  const locked = !!password;
  const response = await post('create', { proof, ciphertext, locked, limit, expires });
  const { id, owner } = await readJson<{ id: string; owner: string }>(response);
  return {
    id,
    owner,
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

export const revoke = ({ id, owner }: Issued) => post('revoke', { id, owner });
