import { db } from '../lib/mongo.ts';
import type { Account } from './account.ts';

type Flow = {
  newsletter: boolean;
  _id: string;
  provider: keyof NonNullable<Account['providers']>;
  appId?: string;
  next: string;
  expires: Date;
};
type Start = Flow & { kind: 'start'; browser: string; verifier: string };
type Step = Flow & {
  kind: 'step';
  confirmation: string;
  attempts: number;
  owner: string;
  version: string;
  subject: string;
  link: boolean;
  factor: boolean;
};
export const flows = db.collection<Start | Step>('oauth_flows');
