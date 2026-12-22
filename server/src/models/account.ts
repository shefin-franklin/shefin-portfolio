import { defaultLogo, type Artwork } from '../shared/profile-art.ts';
import { db } from '../lib/mongo.ts';

export type QrKey = {
  id: string;
  name: string;
  scope: 'images' | 'manage';
  hash: string;
  version: string;
  created: Date;
  expires: Date;
};

export interface Account {
  bookmarks?: string[];
  qrKeys?: QrKey[];
  providers?: Partial<Record<'google' | 'github', string>>;
  socialOnly?: boolean;
  newsletter?: boolean;
  personal?: Artwork & { bio: string; website: string };
  profileVersion?: number;
  factor?: { secret: string; last: number; recovery: string[] };
  firstName?: string;
  lastName?: string;
  phone?: string;
  // Older documents may still carry retired role strings. Only assignedRole interprets them.
  access?: string;
  grantedBy?: string;

  email: string;
  createdAt?: Date;
  lastLogin?: Date;
  setup?: { hash: string; until: Date; email: string };
  invited?: boolean;
  appId?: string;
  suspended?: boolean;
  _id: string;
  name: string;
  owner: string;
  emailVerifiedAt?: Date;
  approval?: { by: string; at: Date };
  version: string;
  salt: string;
  hash: string;
  resetRequest?: string;
  reset?: string;
  until?: Date;
}

// All signup routes start with the same compact logo, without a media upload.
export function newProfile(name: string): NonNullable<Account['personal']> {
  return { bio: '', website: '', photo: '', logo: defaultLogo(name) };
}

export const accounts = db.collection<Account>('accounts');
export const verifications = db.collection<{
  _id: string;
  nonce: string;
  signature: string;
  remaining: number;
  resendAt: Date;
  expires: Date;
}>('signup_codes');
export const sessions = db.collection<{
  owner?: string; // Older sessions predate live device updates.
  device?: string; // Legacy user agent
  deviceLabel?: string;
  started?: Date;
  appId?: string;
  _id: string;
  email: string;
  version: string;
  expires: Date;
}>('sessions');
export const accessSettings = db.collection<{ _id: string; inviteOnly: boolean }>(
  'access_settings'
);
