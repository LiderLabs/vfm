import { Router } from 'express';
import { loadUser, requireAuth, requirePermission } from '../auth/middleware.js';
import { getDashboardStats } from '../content/dashboard-service.js';

// CMS dashboard figures. Login required; every role that can read content may see them.
export const dashboardRouter = Router();

dashboardRouter.use(requireAuth, loadUser);

dashboardRouter.get('/stats', requirePermission('content:read'), async (_req, res) => {
  res.set('Cache-Control', 'no-store'); // always fresh: the dashboard polls this
  res.json(await getDashboardStats());
});
