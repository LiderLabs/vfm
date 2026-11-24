import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';
import { loadUser, requireAuth } from '../auth/middleware.js';
import { permissionsFor } from '../auth/permissions.js';
import { recordAudit } from '../auth/audit.js';

export const authRouter = Router();

// Treat a new "session" as one that starts more than 30 min after the last recorded one,
// so the frontend can call /me freely without flooding the audit log.
const SESSION_WINDOW_MS = 30 * 60 * 1000;

// The frontend calls this right after Clerk sign-in to learn who the user is and what they may do.
authRouter.get('/me', requireAuth, loadUser, async (req, res) => {
  const user = req.currentUser!;
  const now = new Date();

  const isNewSession = !user.lastLoginAt || now.getTime() - user.lastLoginAt.getTime() > SESSION_WINDOW_MS;
  if (isNewSession) {
    await db.update(users).set({ lastLoginAt: now, updatedAt: now }).where(eq(users.id, user.id));
    await recordAudit({ action: 'auth.session_start', userId: user.id, clerkUserId: user.clerkUserId, req });
  }

  res.json({
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.roleKey,
    permissions: permissionsFor(user.roleKey),
  });
});

// The frontend calls this just before Clerk's signOut() so logouts are audited too.
authRouter.post('/logout', requireAuth, loadUser, async (req, res) => {
  const user = req.currentUser!;
  await recordAudit({ action: 'auth.logout', userId: user.id, clerkUserId: user.clerkUserId, req });
  res.status(204).end();
});
