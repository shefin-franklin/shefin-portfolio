import { app } from './app.ts';
import { connect, client } from './config/database.ts';
await connect();
const local = process.argv.includes('--local');
const port = Number((local ? process.env.API_PORT : process.env.PORT) || 4000);
const server = app.listen(port, local ? '127.0.0.1' : '0.0.0.0', () =>
  process.stdout.write('Shefin API ready\n')
);
process.once('SIGTERM', () => server.close(() => void client.close()));
