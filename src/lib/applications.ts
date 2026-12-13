export type Application = { id: string; name: string };
export const applicationCookie = 'admin-application';
export function applicationHeaders() {
  const id = document.querySelector<HTMLElement>('[data-application-id]')?.dataset.applicationId;
  if (!id) throw Error('No active application');
  return { 'X-Application-Id': id };
}
