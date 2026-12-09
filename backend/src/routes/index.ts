import { Router } from 'express';
import { healthRouter } from './health.js';
import { authRouter } from './auth.js';
import { usersRouter } from './users.js';
import { publicRouter } from './public.js';
import { homepageRouter } from './homepage.js';
import { pagesRouter } from './pages.js';
import { dashboardRouter } from './dashboard.js';
import { contactPublicRouter } from './contact-public.js';
import { contactMessagesRouter } from './contact-messages.js';

// Everything is mounted under /api/v1 in app.ts.
export const apiRouter = Router();
apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/public/contact', contactPublicRouter); // no login: the contact form (POST only)
apiRouter.use('/public', publicRouter); // no login: published website content
apiRouter.use('/homepage', homepageRouter); // CMS
apiRouter.use('/pages', pagesRouter); // CMS
apiRouter.use('/dashboard', dashboardRouter); // CMS
apiRouter.use('/contact-messages', contactMessagesRouter); // CMS inbox
// Future: apiRouter.use('/publications', publicationsRouter) etc.