import { db } from '../lib/mongo.ts';
import type { Definition, Entry, Role } from '../shared/forms.ts';

export type FormRecord = {
  _id: string;
  owner: string;
  slot: number;
  config: Definition;
  version: number;
  live: boolean;
  team: { email: string; user: string; role: 'editor' | 'viewer' }[];
  count: number;
  bytes: number;
  rows: Entry[];
  key?: string;
};
export const forms = db.collection<FormRecord>('forms');
export function access(f: FormRecord, user: string): Role | undefined {
  return f.owner === user ? 'owner' : f.team.find((t) => t.user === user)?.role;
}
export class FormError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
export function check(ok: unknown, message: string, status = 409): asserts ok {
  if (!ok) throw new FormError(message, status);
}
export async function removeForms(owner: string) {
  await forms.deleteMany({ owner });
  await forms.updateMany(
    { 'team.user': owner },
    { $pull: { team: { user: owner } }, $inc: { version: 1 } }
  );
}
