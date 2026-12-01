import type { Request } from 'express';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { pages, type PageRow, type User } from '../db/schema.js';
import { recordAudit } from '../auth/audit.js';
import { HttpError } from '../lib/http-error.js';
import type { PagePatchInput } from './schemas.js';

// CMS view: everything, including drafts.
export function toCmsDto(p: PageRow) {
  return {
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    body: p.body,
    heroImage: p.heroImage,
    position: p.position,
    status: p.status as 'draft' | 'published',
    publishedAt: p.publishedAt,
    updatedBy: p.updatedBy,
    updatedAt: p.updatedAt,
  };
}

// Public view: no internal fields (who edited it, draft state).
export function toPublicDto(p: PageRow) {
  return {
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    body: p.body,
    heroImage: p.heroImage,
    publishedAt: p.publishedAt,
    updatedAt: p.updatedAt,
  };
}

// ---------- public ----------

export async function listPublishedPages() {
  const rows = await db.select().from(pages).where(eq(pages.status, 'published')).orderBy(asc(pages.position));
  // The list leaves out the body: it is for menus and cards. Fetch one page for its content.
  return rows.map(({ slug, title, summary, heroImage }) => ({ slug, title, summary, heroImage }));
}

export async function getPublishedPage(slug: string) {
  const [row] = await db
    .select()
    .from(pages)
    .where(and(eq(pages.slug, slug), eq(pages.status, 'published')))
    .limit(1);
  // Drafts look exactly like pages that do not exist.
  if (!row) throw new HttpError(404, 'not_found', 'Page not found.');
  return toPublicDto(row);
}

// ---------- CMS ----------

export async function listAllPages() {
  return db.select().from(pages).orderBy(asc(pages.position));
}

export async function getPage(slug: string): Promise<PageRow> {
  const [row] = await db.select().from(pages).where(eq(pages.slug, slug)).limit(1);
  if (!row) throw new HttpError(404, 'not_found', 'Page not found.');
  return row;
}

// Edits to a page that is already published go live straight away (the office wants updates live
// whenever they choose). Draft pages stay hidden until published.
export async function updatePage(actor: User, slug: string, patch: PagePatchInput, req: Request): Promise<PageRow> {
  const page = await getPage(slug);

  const changes: Partial<Pick<PageRow, 'title' | 'summary' | 'body' | 'heroImage'>> = {};
  const fields: string[] = [];
  if (patch.title !== undefined && patch.title !== page.title) {
    changes.title = patch.title;
    fields.push('title');
  }
  if (patch.summary !== undefined && patch.summary !== page.summary) {
    changes.summary = patch.summary;
    fields.push('summary');
  }
  if (patch.body !== undefined && patch.body !== page.body) {
    changes.body = patch.body;
    fields.push('body');
  }
  if (patch.heroImage !== undefined && patch.heroImage !== page.heroImage) {
    changes.heroImage = patch.heroImage; // null clears the image
    fields.push('heroImage');
  }
  if (fields.length === 0) return page;

  const [row] = await db
    .update(pages)
    .set({ ...changes, updatedBy: actor.id, updatedAt: new Date() })
    .where(eq(pages.slug, slug))
    .returning();

  await recordAudit({
    action: 'page.updated',
    userId: actor.id,
    clerkUserId: actor.clerkUserId,
    req,
    metadata: { slug, fields, status: row.status },
  });
  return row;
}

export async function setPagePublished(actor: User, slug: string, publish: boolean, req: Request): Promise<PageRow> {
  const page = await getPage(slug);
  const target = publish ? 'published' : 'draft';
  if (page.status === target) return page;

  if (publish && page.body.trim() === '') {
    throw new HttpError(409, 'empty_page', 'Add some content before publishing this page.');
  }

  const now = new Date();
  const [row] = await db
    .update(pages)
    .set({
      status: target,
      publishedAt: publish ? now : page.publishedAt,
      updatedBy: actor.id,
      updatedAt: now,
    })
    .where(eq(pages.slug, slug))
    .returning();

  await recordAudit({
    action: publish ? 'page.published' : 'page.unpublished',
    userId: actor.id,
    clerkUserId: actor.clerkUserId,
    req,
    metadata: { slug },
  });
  return row;
}
