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
  // Render (and most hosts) put a proxy in front of the app. Without this every visitor looks like
  // the proxy's IP, so the rate limiter would count the whole world as one person.
  if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

  // Public forms get a tight body limit. This must come before the general parser below: whichever
  // parser sees the body first wins.
  app.use('/api/v1/public', express.json({ limit: '32kb' }));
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
    // Errors raised by the JSON body parser itself: a body over the size limit, or invalid JSON.
    const parserType = (err as { type?: string } | null)?.type;
    if (parserType === 'entity.too.large') {
      res.status(413).json({ error: 'payload_too_large', message: 'The request is too large.' });
      return;
    }
    if (parserType === 'entity.parse.failed') {
      res.status(400).json({ error: 'invalid_json', message: 'The request body is not valid JSON.' });
      return;
    }
    console.error(err);
    res.status(500).json({ error: 'internal_error', message: 'Something went wrong.' });
  });

  return app;
}
