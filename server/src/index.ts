import { runEventJobs } from './services/event-jobs.ts';
import { cleanArtwork } from './services/artwork.ts';
import { finishRemovals } from './services/account-removal.ts';
import { clearGuestLinks } from './models/short-links.ts';
import {
  archiveLabProjects,
  seedDataProjects,
  seedGradeProject,
  seedBioProject,
  seedQrProject,
  seedShortener
} from './services/seed-projects.ts';
import { app } from './app.ts';
import { connect, client } from './config/database.ts';
import { watchVersions } from './services/live.ts';
import { watchChanges } from './services/portfolio-store.ts';
import { startScheduler } from './services/schedule.ts';
await connect();
await seedQrProject().catch(() =>
  console.warn('QR project seed deferred. Check stored portfolio data.')
);
await seedShortener().catch(() =>
  console.warn('URL shortener project seed deferred. Check stored portfolio data.')
);
await seedBioProject().catch(() =>
  console.warn('Link page project seed deferred. Check stored portfolio data.')
);
await seedGradeProject().catch(() =>
  console.warn('GradeScope project seed deferred. Check stored portfolio data.')
);
await seedDataProjects().catch(() =>
  console.warn('Data project seed deferred. Check stored portfolio data.')
);
await archiveLabProjects().catch(() =>
  console.warn('Tool collection archive deferred. Check stored portfolio data.')
);
const cleanup = () =>
  void clearGuestLinks().catch(() => console.warn('Guest link cleanup deferred.'));
cleanup();
setInterval(cleanup, 3600000).unref();
const retryRemovals = () =>
  void finishRemovals().catch(() => console.warn('Account cleanup will retry.'));
retryRemovals();
setInterval(retryRemovals, 60000).unref();
async function pruneArtwork() {
  try {
    await cleanArtwork();
  } catch {
    console.warn('Cloudinary artwork cleanup deferred.');
  }
  if (!shutdown.signal.aborted) setTimeout(pruneArtwork, 60000).unref();
}
const stopScheduler = startScheduler();
const shutdown = new AbortController();
void pruneArtwork();
async function processEvents() {
  try {
    await runEventJobs();
  } catch {
    console.warn('Event processing will retry.');
  }
  if (!shutdown.signal.aborted) setTimeout(processEvents, 30000).unref();
}
void processEvents();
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
const local = process.argv.includes('--local');
const port = Number((local ? process.env.API_PORT : process.env.PORT) || 4000);
const server = app.listen(port, local ? '127.0.0.1' : '0.0.0.0', () =>
  process.stdout.write('Shefin API ready\n')
);
// Bound slow uploads without cutting off the 20-second live response polls.
server.headersTimeout = 15000;
server.requestTimeout = 30000;
function drain() {
  if (shutdown.signal.aborted) return;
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
