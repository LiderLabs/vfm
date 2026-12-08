import type { Request } from 'express';
import { db } from '../db/client.js';
import { auditLogs } from '../db/schema.js';

interface AuditInput {
  action: string;
  userId?: string | null;
  clerkUserId?: string | null;
  req?: Request;
  metadata?: Record<string, unknown>;
}

// Never lets an audit failure break the request, but does log it loudly.
export async function recordAudit({ action, userId, clerkUserId, req, metadata }: AuditInput) {
  try {
    await db.insert(auditLogs).values({
      action,
      userId: userId ?? null,
      clerkUserId: clerkUserId ?? null,
      ipAddress: req?.ip ?? null,
      userAgent: req?.get('user-agent') ?? null,
      metadata: metadata ?? null,
    });
  } catch (err) {
    console.error('AUDIT WRITE FAILED', action, err);
  }
}
