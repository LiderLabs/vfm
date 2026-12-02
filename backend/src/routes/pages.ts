import { Router } from 'express';
import { loadUser, requireAuth, requirePermission } from '../auth/middleware.js';
import { getPage, listAllPages, setPagePublished, toCmsDto, updatePage } from '../content/pages-service.js';
import { pagePatchInput, slugParam } from '../content/schemas.js';
import { HttpError } from '../lib/http-error.js';
import { parse } from '../lib/validate.js';

// CMS side of the destination pages. Login required. The set of pages is fixed (seeded):
// there is deliberately no create or delete endpoint.
export const pagesRouter = Router();

pagesRouter.use(requireAuth, loadUser);

function slugOf(raw: unknown): string {
  const slug = slugParam.safeParse(raw);
  if (!slug.success) throw new HttpError(404, 'not_found', 'Page not found.');
  return slug.data;
}

pagesRouter.get('/', requirePermission('content:read'), async (_req, res) => {
  res.json((await listAllPages()).map(toCmsDto));
});

pagesRouter.get('/:slug', requirePermission('content:read'), async (req, res) => {
  res.json(toCmsDto(await getPage(slugOf(req.params.slug))));
});

pagesRouter.patch('/:slug', requirePermission('content:write'), async (req, res) => {
  const patch = parse(pagePatchInput, req.body);
  res.json(toCmsDto(await updatePage(req.currentUser!, slugOf(req.params.slug), patch, req)));
});

pagesRouter.post('/:slug/publish', requirePermission('content:publish'), async (req, res) => {
  res.json(toCmsDto(await setPagePublished(req.currentUser!, slugOf(req.params.slug), true, req)));
});

pagesRouter.post('/:slug/unpublish', requirePermission('content:publish'), async (req, res) => {
  res.json(toCmsDto(await setPagePublished(req.currentUser!, slugOf(req.params.slug), false, req)));
});
