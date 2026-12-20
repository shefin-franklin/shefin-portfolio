import { AuthForm } from '@/features/authentication/auth-form';
export const metadata = { title: 'reset' };
export default function Page() {
  return <AuthForm mode='reset' />;
}
