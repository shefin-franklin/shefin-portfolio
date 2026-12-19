import { seedQrProject } from './services/seed-qr.ts';
import { app } from './app.ts';
import { connect, client } from './config/database.ts';
import { watchChanges } from './services/portfolio-store.ts';
import { startScheduler } from './services/schedule.ts';
await connect();
await seedQrProject().catch(() =>
  console.warn('QR project seed deferred. Check stored portfolio data.')
);
const stopScheduler = startScheduler();
const shutdown = new AbortController();
async function monitor() {
  while (!shutdown.signal.aborted) {
    try {
      await watchChanges();
      return;
    } catch {
      if (shutdown.signal.aborted) return;
      console.warn('Change stream unavailable. Using revision polling until reconnect.');
      await new Promise((resolve) => setTimeout(resolve, 30000).unref());
    }
  }
}
void monitor();
const local = process.argv.includes('--local');
const port = Number((local ? process.env.API_PORT : process.env.PORT) || 4000);
const server = app.listen(port, local ? '127.0.0.1' : '0.0.0.0', () =>
  process.stdout.write('Shefin API ready\n')
);
process.once('SIGTERM', () => {
  stopScheduler();
  shutdown.abort();
  server.close(() => void client.close());
});
