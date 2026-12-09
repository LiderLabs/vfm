import type { Request } from 'express';
import { count, desc, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { contactMessages, users, type ContactMessageRow, type User } from '../db/schema.js';
import { recordAudit } from '../auth/audit.js';
import { HttpError } from '../lib/http-error.js';
import { CONTACT_STATUSES, type ContactInput, type ContactStatus } from './contact-schemas.js';

// ---------- public ----------

export async function createContactMessage(input: ContactInput): Promise<void> {
  await db.insert(contactMessages).values({
    name: input.name,
    email: input.email,
    department: input.department,
    message: input.message,
  });
}

// ---------- CMS ----------

const PREVIEW_CHARS = 140;

function toListItem(r: ContactMessageRow) {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    department: r.department,
    preview: r.message.length > PREVIEW_CHARS ? `${r.message.slice(0, PREVIEW_CHARS).trimEnd()}…` : r.message,
    status: r.status as ContactStatus,
    createdAt: r.createdAt,
  };
}

async function toDetail(r: ContactMessageRow) {
  let handledByName: string | null = null;
  if (r.handledBy) {
    const [u] = await db.select().from(users).where(eq(users.id, r.handledBy)).limit(1);
    if (u) handledByName = [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email;
  }
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    department: r.department,
    message: r.message,
    status: r.status as ContactStatus,
    handledByName,
    handledAt: r.handledAt,
    createdAt: r.createdAt,
  };
}

export async function listContactMessages(opts: { status?: ContactStatus; limit: number; offset: number }) {
  const where = opts.status ? eq(contactMessages.status, opts.status) : undefined;
  const [rows, totals, perStatus] = await Promise.all([
    db.select().from(contactMessages).where(where).orderBy(desc(contactMessages.createdAt)).limit(opts.limit).offset(opts.offset),
    db.select({ n: count() }).from(contactMessages).where(where),
    db.select({ status: contactMessages.status, n: count() }).from(contactMessages).groupBy(contactMessages.status),
  ]);

  const counts: Record<string, number> = Object.fromEntries(CONTACT_STATUSES.map((s) => [s, 0]));
  for (const r of perStatus) counts[r.status] = Number(r.n);

  return {
    items: rows.map(toListItem),
    total: Number(totals[0]?.n ?? 0),
    counts, // always for the whole inbox, whatever filter is applied
  };
}

async function getRow(id: string): Promise<ContactMessageRow> {
  const [row] = await db.select().from(contactMessages).where(eq(contactMessages.id, id)).limit(1);
  if (!row) throw new HttpError(404, 'not_found', 'Message not found.');
  return row;
}

// Opening a message is audited: it holds other people's personal details.
export async function getContactMessage(actor: User, id: string, req: Request) {
  const row = await getRow(id);
  await recordAudit({ action: 'contact.viewed', userId: actor.id, clerkUserId: actor.clerkUserId, req, metadata: { id } });
  return toDetail(row);
}

export async function setContactStatus(actor: User, id: string, status: ContactStatus, req: Request) {
  const row = await getRow(id);
  if (row.status === status) return toDetail(row);

  const [updated] = await db
    .update(contactMessages)
    .set({ status, handledBy: actor.id, handledAt: new Date() })
    .where(eq(contactMessages.id, id))
    .returning();

  await recordAudit({
    action: 'contact.status_changed',
    userId: actor.id,
    clerkUserId: actor.clerkUserId,
    req,
    metadata: { id, from: row.status, to: status },
  });
  return toDetail(updated);
}
