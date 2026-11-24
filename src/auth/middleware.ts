import type { NextFunction, Request, Response } from 'express';
import { getAuth } from '@clerk/express';
import { eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { users, type User } from '../db/schema.js';
import { hasPermission, type Permission } from './permissions.js';
import { recordAudit } from './audit.js';

// Tell TypeScript that our middleware adds these fields to the request.
declare global {
  namespace Express {
    interface Request {
      clerkUserId?: string;
      currentUser?: User;
    }
  }
}

// Step 1: is there a valid Clerk session token? (Clerk does the cryptographic check.)
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: 'unauthenticated', message: 'Sign in required.' });
    return;
  }
  req.clerkUserId = userId;
  next();
}

// Step 2: is this Clerk user actually provisioned in OUR database, and active?
// The CMS is invite-only: a valid Clerk login alone is not enough.
export async function loadUser(req: Request, res: Response, next: NextFunction) {
  const clerkUserId = req.clerkUserId!;
  const [user] = await db.select().from(users).where(eq(users.clerkUserId, clerkUserId)).limit(1);

  if (!user) {
    await recordAudit({ action: 'auth.denied', clerkUserId, req, metadata: { reason: 'not_provisioned' } });
    res.status(403).json({ error: 'not_provisioned', message: 'Your account has not been granted CMS access.' });
    return;
  }
  if (!user.isActive) {
    await recordAudit({ action: 'auth.denied', userId: user.id, clerkUserId, req, metadata: { reason: 'inactive' } });
    res.status(403).json({ error: 'inactive', message: 'Your account has been deactivated.' });
    return;
  }
  req.currentUser = user;
  next();
}

// Step 3 (per route): does the user's role allow this action?
export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.currentUser || !hasPermission(req.currentUser.roleKey, permission)) {
      res.status(403).json({ error: 'forbidden', message: 'You do not have permission to do this.' });
      return;
    }
    next();
  };
}
