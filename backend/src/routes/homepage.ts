import { Router } from 'express';
import { loadUser, requireAuth, requirePermission } from '../auth/middleware.js';
import { getHomepage, replaceHomepage } from '../content/homepage-service.js';
import { homepageInput } from '../content/schemas.js';
import { parse } from '../lib/validate.js';

// CMS side of the homepage. Login required.
export const homepageRouter = Router();

homepageRouter.use(requireAuth, loadUser);

homepageRouter.get('/', requirePermission('content:read'), async (_req, res) => {
  res.json(await getHomepage());
});

// Saving goes live immediately, so it needs the publish permission (admin and editor today).
homepageRouter.put('/', requirePermission('content:publish'), async (req, res) => {
  const input = parse(homepageInput, req.body);
  res.json(await replaceHomepage(req.currentUser!, input, req));
});
