import type { Request } from 'express';
import { asc } from 'drizzle-orm';
import { db } from '../db/client.js';
import { homepageActions, homepageSlides, homepageStats, pages, type User } from '../db/schema.js';
import { recordAudit } from '../auth/audit.js';
import { HttpError } from '../lib/http-error.js';
import { DEFAULT_HOMEPAGE, type HomepageContent } from './defaults.js';
import type { HomepageInput } from './schemas.js';

// What the API returns. Same field names as the frontend mock, plus an id per item (for React keys).
export interface HomepageDto {
  heroSlides: (HomepageContent['heroSlides'][number] & { id: string })[];
  stats: (HomepageContent['stats'][number] & { id: string })[];
  publicActions: (HomepageContent['publicActions'][number] & { id: string })[];
  updatedAt: Date | null; // null = never saved, the built-in defaults are being served
}

const SECTIONS = ['heroSlides', 'stats', 'publicActions'] as const;

// Drop ids and timestamps so two versions of the homepage can be compared.
function plain(c: HomepageContent | HomepageDto): HomepageContent {
  return {
    heroSlides: c.heroSlides.map(({ headline1, headline2, subheadline, btnText, btnLink, bgImage }) => ({
      headline1, headline2, subheadline, btnText, btnLink, bgImage,
    })),
    stats: c.stats.map(({ label, value }) => ({ label, value })),
    publicActions: c.publicActions.map(({ title, description, link }) => ({ title, description, link })),
  };
}

function defaultsDto(): HomepageDto {
  const d = DEFAULT_HOMEPAGE;
  return {
    heroSlides: d.heroSlides.map((s, i) => ({ id: `default-slide-${i + 1}`, ...s })),
    stats: d.stats.map((s, i) => ({ id: `default-stat-${i + 1}`, ...s })),
    publicActions: d.publicActions.map((a, i) => ({ id: `default-action-${i + 1}`, ...a })),
    updatedAt: null,
  };
}

export async function getHomepage(): Promise<HomepageDto> {
  const [slides, stats, actions] = await Promise.all([
    db.select().from(homepageSlides).orderBy(asc(homepageSlides.position)),
    db.select().from(homepageStats).orderBy(asc(homepageStats.position)),
    db.select().from(homepageActions).orderBy(asc(homepageActions.position)),
  ]);

  // A saved homepage always has at least one slide (the API enforces it), so "all empty" can only
  // mean nobody has saved yet. Serve the defaults so the public site is never blank.
  if (slides.length === 0 && stats.length === 0 && actions.length === 0) return defaultsDto();

  const times = [...slides, ...stats, ...actions].map((r) => r.updatedAt.getTime());
  return {
    heroSlides: slides.map((s) => ({
      id: s.id,
      headline1: s.headline1,
      headline2: s.headline2,
      subheadline: s.subheadline,
      btnText: s.btnText,
      btnLink: s.btnLink,
      bgImage: s.bgImage,
    })),
    stats: stats.map((s) => ({ id: s.id, label: s.label, value: s.value })),
    publicActions: actions.map((a) => ({ id: a.id, title: a.title, description: a.description, link: a.link })),
    updatedAt: new Date(Math.max(...times)),
  };
}

// A link of the form /pages/<slug> must point at a page that exists (draft or published),
// so a button can never lead to a page that is not there.
async function assertPageLinksExist(input: HomepageInput) {
  const links = [...input.heroSlides.map((s) => s.btnLink), ...input.publicActions.map((a) => a.link)];
  const slugs = [...new Set(links.map((l) => /^\/pages\/([^/#]+)/.exec(l)?.[1]).filter((s): s is string => !!s))];
  if (slugs.length === 0) return;

  const existing = new Set((await db.select({ slug: pages.slug }).from(pages)).map((p) => p.slug));
  const missing = slugs.filter((s) => !existing.has(s));
  if (missing.length > 0) {
    throw new HttpError(400, 'unknown_page', `Link points to a page that does not exist: ${missing.join(', ')}`);
  }
}

// Replace the whole homepage. Saves go live immediately (the public endpoint reads these tables).
export async function replaceHomepage(actor: User, input: HomepageInput, req: Request): Promise<HomepageDto> {
  await assertPageLinksExist(input);

  const current = await getHomepage();
  const before = plain(current);
  const changed = SECTIONS.filter((s) => JSON.stringify(before[s]) !== JSON.stringify(input[s]));

  // Saving unchanged content is a no-op, unless the defaults were never stored: then store them.
  if (changed.length === 0 && current.updatedAt !== null) return current;

  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.delete(homepageSlides);
    await tx.delete(homepageStats);
    await tx.delete(homepageActions);

    await tx.insert(homepageSlides).values(input.heroSlides.map((s, position) => ({ ...s, position, updatedAt: now })));
    if (input.stats.length > 0) {
      await tx.insert(homepageStats).values(input.stats.map((s, position) => ({ ...s, position, updatedAt: now })));
    }
    if (input.publicActions.length > 0) {
      await tx
        .insert(homepageActions)
        .values(input.publicActions.map((a, position) => ({ ...a, position, updatedAt: now })));
    }
  });

  await recordAudit({
    action: 'homepage.updated',
    userId: actor.id,
    clerkUserId: actor.clerkUserId,
    req,
    metadata: {
      sections: changed.length > 0 ? changed : ['initial_save'],
      counts: { heroSlides: input.heroSlides.length, stats: input.stats.length, publicActions: input.publicActions.length },
    },
  });

  return getHomepage();
}
