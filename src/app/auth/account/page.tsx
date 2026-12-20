import { Account } from '@/features/authentication/account/workspace';
export const metadata = { title: 'My account', robots: { index: false, follow: false } };
export default function Page() {
  return <Account />;
}
