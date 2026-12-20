export type Application = { id: string; name: string };
// Dashboard reads and writes must agree even if a former selection cookie is still present.
export const portfolioApp = { id: 'portfolio', name: 'Portfolio' } as const;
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

// Programmatic navigation bypasses the editor's click and beforeunload handlers.
export function canNavigate() {
  return window.dispatchEvent(new Event('dashboard:navigate', { cancelable: true }));
}
