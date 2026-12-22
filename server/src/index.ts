import { finishRemovals } from './services/account-removal.ts';
import { clearGuestLinks } from './models/short-links.ts';
import { seedQrProject, seedShortener } from './services/seed-projects.ts';
import { app } from './app.ts';
import { connect, client } from './config/database.ts';
import { watchVersions } from './services/live.ts';
import { watchChanges } from './services/portfolio-store.ts';
import { startScheduler } from './services/schedule.ts';
const local = process.argv.includes('--local');
const configuredPort = (local ? process.env.API_PORT : process.env.PORT) || '4000';
const port = Number(configuredPort);
if (!/^\d+$/.test(configuredPort) || port < 1 || port > 65535) {
  throw new Error('Expected a TCP port between 1 and 65535 for ' + (local ? 'API_PORT' : 'PORT'));
}
await connect();
await seedQrProject().catch(() =>
  console.warn('QR project seed deferred. Check stored portfolio data.')
);
await seedShortener().catch(() =>
  console.warn('URL shortener project seed deferred. Check stored portfolio data.')
);
const cleanup = () =>
  void clearGuestLinks().catch(() => console.warn('Guest link cleanup deferred.'));
cleanup();
const guestTimer = setInterval(cleanup, 3600000).unref();
const retryRemovals = () =>
  void finishRemovals().catch(() => console.warn('Account cleanup will retry.'));
retryRemovals();
const removalTimer = setInterval(retryRemovals, 60000).unref();
const stopScheduler = startScheduler();
const shutdown = new AbortController();
async function monitor(watch: () => Promise<void>) {
  while (!shutdown.signal.aborted) {
    try {
      await watch();
      return;
    } catch {
      if (shutdown.signal.aborted) return;
      console.warn('Change stream unavailable. Using revision polling until reconnect.');
      await new Promise((resolve) => setTimeout(resolve, 30000).unref());
    }
  }
}
void monitor(watchChanges);
void monitor(watchVersions);
const server = app.listen(port, local ? '127.0.0.1' : '0.0.0.0', () =>
  process.stdout.write('Shefin API ready\n')
);
// Bound slow uploads without cutting off the 20-second live response polls.
server.headersTimeout = 15000;
server.requestTimeout = 30000;
function drain() {
  if (shutdown.signal.aborted) return;
  clearInterval(guestTimer);
  clearInterval(removalTimer);
  stopScheduler();
  shutdown.abort();
  const deadline = setTimeout(() => server.closeAllConnections(), 25000);
  deadline.unref();
  server.close(() => {
    clearTimeout(deadline);
    void client.close();
  });
}
process.once('SIGTERM', drain);
process.once('SIGINT', drain);
