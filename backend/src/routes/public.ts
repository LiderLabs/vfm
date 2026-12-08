import { Router } from 'express';
import { getHomepage } from '../content/homepage-service.js';
import { getPublishedPage, listPublishedPages } from '../content/pages-service.js';
import { slugParam } from '../content/schemas.js';
import { HttpError } from '../lib/http-error.js';

// Public website content. No login. Read-only, published content only.
export const publicRouter = Router();

// Short cache so a busy public site does not hit the database on every visit.
// Editor changes appear within a minute.
publicRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'public, max-age=60');
  next();
});

publicRouter.get('/homepage', async (_req, res) => {
  const { updatedAt: _ignored, ...content } = await getHomepage();
  res.json(content);
});

publicRouter.get('/pages', async (_req, res) => {
  res.json(await listPublishedPages());
});

publicRouter.get('/pages/:slug', async (req, res) => {
  const slug = slugParam.safeParse(req.params.slug);
  if (!slug.success) throw new HttpError(404, 'not_found', 'Page not found.');
  res.json(await getPublishedPage(slug.data));
});
