// Figures for the CMS dashboard. Each one is its own function so it can be switched to a real
// database count the moment its module exists. Until then it returns 0 on purpose: there is no
// table to count yet (publications, sanctions, complaints and projects are still to be built).
//
// To go live for one figure, replace its function with a count, for example:
//   import { count, eq } from 'drizzle-orm';
//   publishedNotices: async () => (await db.select({ n: count() }).from(publications).where(eq(publications.status, 'published')))[0].n,

export interface DashboardStats {
  pendingComplaints: number;
  publishedNotices: number;
  activeProjects: number;
  debarredContractors: number;
  generatedAt: string;
}

const counters = {
  pendingComplaints: async () => 0, // TODO: complaints table
  publishedNotices: async () => 0, // TODO: publications table
  activeProjects: async () => 0, // TODO: projects table
  debarredContractors: async () => 0, // TODO: sanctions table
};

export async function getDashboardStats(): Promise<DashboardStats> {
  const [pendingComplaints, publishedNotices, activeProjects, debarredContractors] = await Promise.all([
    counters.pendingComplaints(),
    counters.publishedNotices(),
    counters.activeProjects(),
    counters.debarredContractors(),
  ]);
  return { pendingComplaints, publishedNotices, activeProjects, debarredContractors, generatedAt: new Date().toISOString() };
}
