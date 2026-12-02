// Seeds the destination pages. Safe to re-run: it only adds slugs that are missing and never
// overwrites a page an editor has already worked on. Needs no Clerk keys, so it is also the
// way to fill an empty production database (run it once after the first deploy).
// The homepage needs no seeding: the API serves built-in defaults until the first save.
import { env } from '../config/env.js';
import { db, pool } from '../db/client.js';
import { eq } from 'drizzle-orm';
import { pages } from '../db/schema.js';
import { DEFAULT_PAGES } from '../content/defaults.js';
import { recordAudit } from '../auth/audit.js';

async function main() {
  const inserted = await db
    .insert(pages)
    .values(DEFAULT_PAGES.map((p, position) => ({ ...p, position, status: 'draft', body: '' })))
    .onConflictDoNothing({ target: pages.slug })
    .returning({ slug: pages.slug });

  // Keep the display order in step with the list above (order is not editor content).
  for (const [position, p] of DEFAULT_PAGES.entries()) {
    await db.update(pages).set({ position }).where(eq(pages.slug, p.slug));
  }

  console.log(`Pages: ${inserted.length} added, ${DEFAULT_PAGES.length - inserted.length} already existed (${env.NODE_ENV}).`);
  if (inserted.length > 0) {
    await recordAudit({ action: 'content.seeded', metadata: { pages: inserted.map((r) => r.slug) } });
  }
  await pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});