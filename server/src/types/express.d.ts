import type { Account } from '../models/account.ts';

declare global {
  namespace Express {
    interface Request {
      account: Account;
      dataOwner: string;
      application?: { id: string; name: string };
    }
  }
}
