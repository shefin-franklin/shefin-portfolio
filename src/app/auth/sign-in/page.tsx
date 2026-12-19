import { AuthForm } from '../auth-form';
export const metadata = { title: 'sign-in' };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <AuthForm returnToQr={next === '/qr'} mode='login' />;
}
