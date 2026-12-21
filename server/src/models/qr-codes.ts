import { db } from '../lib/mongo.ts';

// New codes belong to the creating portfolio account. Older anonymous codes
// remain scannable, but cannot be claimed by an account using the scan link.
type Code = {
  _id: string;
  proofHash: string;
  creator?: string;
  label?: string;
  created?: Date;
  opens?: number;
  paused?: boolean;
  ownerHash?: string;
  ciphertext: string;
  locked: boolean;
  remaining: number | null;
  expires: Date | null;
};
export const codes = db.collection<Code>('qr_codes');
