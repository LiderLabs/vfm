import { env } from './config/env.js';
import { createApp } from './app.js';
import { pool } from './db/client.js';

const app = createApp();
const server = app.listen(env.PORT, () => {
  console.log(`vfm-api listening on http://localhost:${env.PORT}  (${env.NODE_ENV})`);
});

// Close cleanly on Ctrl+C / container stop.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  });
}
