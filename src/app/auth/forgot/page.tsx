import { AuthForm } from '@/features/authentication/auth-form';
export const metadata = { title: 'forgot' };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <AuthForm returnTo={next} mode='forgot' />;
}
