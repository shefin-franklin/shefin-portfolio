export type Application = { id: string; name: string };
export const applicationCookie = 'admin-application';
export function applicationHeaders() {
  const id = document.querySelector<HTMLElement>('[data-application-id]')?.dataset.applicationId;
  if (!id) throw Error('No active application');
  return { 'X-Application-Id': id };
}

export function authPaths(app?: Application) {
  const scoped = app && app.id !== 'portfolio';
  return {
    base: scoped ? '/apps/' + app.id : '/auth',
    api: scoped ? '/api/apps/' + app.id + '/auth' : '/api/auth'
  };
}
