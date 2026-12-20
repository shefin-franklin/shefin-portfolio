import { AuthForm } from '@/features/authentication/auth-form';
export const metadata = { title: 'sign-up' };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <AuthForm returnTo={next} mode='signup' />;
}
