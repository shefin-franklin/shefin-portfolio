import { NextResponse, type NextRequest } from 'next/server';
import { getApplications } from '@/lib/backend';
import { applicationCookie } from '@/lib/applications';

export async function POST(request: NextRequest) {
  if (request.headers.get('sec-fetch-site') !== 'same-origin')
    return new Response(null, { status: 403 });
  const data = await request.formData();
  const id = data.get('application');
  const path = data.get('path');
  const { apps } = await getApplications();
  if (!apps.some((app) => app.id === id) || typeof id !== 'string')
    return new Response(null, { status: 404 });
  // Retain lists, but never carry a record ID, search or pagination to a different app.
  const destination =
    path === '/admin/authentication' || path === '/admin/users' || path === '/admin/product'
      ? path
      : id === 'portfolio'
        ? '/admin'
        : '/admin/overview';
  const response = new NextResponse(null, { status: 303, headers: { Location: destination } });
  response.cookies.set(applicationCookie, id, {
    path: '/admin',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 30
  });
  return response;
}
