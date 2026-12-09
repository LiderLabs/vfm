import { Router } from 'express';
import { createContactMessage } from '../submissions/contact-service.js';
import { contactInput } from '../submissions/contact-schemas.js';
import { publicWriteLimiter } from '../lib/rate-limit.js';
import { parse } from '../lib/validate.js';

// POST /api/v1/public/contact. No login, so it is the one open door into the database:
// small body limit (set in app.ts), strict validation, rate limit, honeypot.
export const contactPublicRouter = Router();

contactPublicRouter.post(
  '/',
  publicWriteLimiter({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    message: 'Too many messages from this connection. Please try again later.',
  }),
  async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const input = parse(contactInput, req.body);

    // Honeypot tripped: answer exactly like a success so the bot learns nothing, store nothing.
    if (input.website) {
      res.status(201).json({ ok: true });
      return;
    }

    await createContactMessage(input);
    res.status(201).json({ ok: true });
  },
);
