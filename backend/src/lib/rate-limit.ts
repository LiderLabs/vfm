import { rateLimit } from 'express-rate-limit';

// Rate limiter for public write endpoints. Counts are kept in memory per server process, which is
// right for a single Render instance. If the API is ever scaled to several instances, swap in a
// shared store (the `store` option) so limits are counted across all of them.
export function publicWriteLimiter(opts: { windowMs: number; limit: number; message: string }) {
  return rateLimit({
    windowMs: opts.windowMs,
    limit: opts.limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: 'rate_limited', message: opts.message });
    },
  });
}
