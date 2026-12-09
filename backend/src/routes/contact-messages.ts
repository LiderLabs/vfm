import { Router } from 'express';
import { loadUser, requireAuth, requirePermission } from '../auth/middleware.js';
import { getContactMessage, listContactMessages, setContactStatus } from '../submissions/contact-service.js';
import { contactListQuery, contactStatusInput, uuidParam } from '../submissions/contact-schemas.js';
import { HttpError } from '../lib/http-error.js';
import { parse } from '../lib/validate.js';

// CMS inbox for the /contact form. Login required. Admin and editor only (viewer has no
// submissions permissions).
export const contactMessagesRouter = Router();

contactMessagesRouter.use(requireAuth, loadUser);
contactMessagesRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

function idOf(raw: unknown): string {
  const id = uuidParam.safeParse(raw);
  if (!id.success) throw new HttpError(404, 'not_found', 'Message not found.');
  return id.data;
}

contactMessagesRouter.get('/', requirePermission('submissions:read'), async (req, res) => {
  res.json(await listContactMessages(parse(contactListQuery, req.query)));
});

contactMessagesRouter.get('/:id', requirePermission('submissions:read'), async (req, res) => {
  res.json(await getContactMessage(req.currentUser!, idOf(req.params.id), req));
});

contactMessagesRouter.patch('/:id', requirePermission('submissions:manage'), async (req, res) => {
  const { status } = parse(contactStatusInput, req.body);
  res.json(await setContactStatus(req.currentUser!, idOf(req.params.id), status, req));
});
