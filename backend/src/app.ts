import { env } from './config/env.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { clerkMiddleware } from '@clerk/express';
import { apiRouter } from './routes/index.js';
import { HttpError } from './lib/http-error.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      allowedHeaders: ['Content-Type', 'Authorization'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  // Reads the Clerk session token from the Authorization header on every request.
  app.use(clerkMiddleware());

  app.use('/api/v1', apiRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  // Express 5 forwards errors from async handlers here automatically.
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    // Expected, deliberate errors (validation, permission rules, duplicates) carry their own status.
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.code, message: err.message });
      return;
    }
    console.error(err);
    res.status(500).json({ error: 'internal_error', message: 'Something went wrong.' });
  });

  return app;
}
