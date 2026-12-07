// Figures for the CMS dashboard. Each one is its own function so it can be switched to a real
// database count the moment its module exists.
//
// Live now: activePages and draftContent (counted from the pages table).
// Still 0 on purpose: there is no table to count yet (publications, sanctions, complaints,
// projects, media). To go live for one, replace its function with a count, for example:
//   publishedNotices: async () => (await db.select({ n: count() }).from(publications).where(eq(publications.status, 'published')))[0].n,

import { count, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { pages } from '../db/schema.js';

export interface DashboardStats {
  pendingComplaints: number;
  publishedNotices: number;
  activeProjects: number;
  debarredContractors: number;
  activePages: number;
  draftContent: number;
  mediaAssets: number;
  generatedAt: string;
}

const pagesWithStatus = async (status: 'published' | 'draft') =>
  Number((await db.select({ n: count() }).from(pages).where(eq(pages.status, status)))[0]?.n ?? 0);

const counters = {
  pendingComplaints: async () => 0, // TODO: complaints table
  publishedNotices: async () => 0, // TODO: publications table
  activeProjects: async () => 0, // TODO: projects table
  debarredContractors: async () => 0, // TODO: sanctions table
  activePages: () => pagesWithStatus('published'),
  draftContent: () => pagesWithStatus('draft'),
  mediaAssets: async () => 0, // TODO: media table
};

export async function getDashboardStats(): Promise<DashboardStats> {
  const [pendingComplaints, publishedNotices, activeProjects, debarredContractors, activePages, draftContent, mediaAssets] =
    await Promise.all([
      counters.pendingComplaints(),
      counters.publishedNotices(),
      counters.activeProjects(),
      counters.debarredContractors(),
      counters.activePages(),
      counters.draftContent(),
      counters.mediaAssets(),
    ]);
  return {
    pendingComplaints,
    publishedNotices,
    activeProjects,
    debarredContractors,
    activePages,
    draftContent,
    mediaAssets,
    generatedAt: new Date().toISOString(),
  };
}
