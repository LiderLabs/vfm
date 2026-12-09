// THE single place that defines roles and what they may do.
// When the officials tell us their real requirements, this is the file we edit.

export const ROLE_DEFINITIONS = [
  { key: 'admin', label: 'Admin', description: 'Full access, including creating and managing other users.' },
  { key: 'editor', label: 'Editor', description: 'Create, edit and publish website content.' },
  { key: 'viewer', label: 'Viewer', description: 'Read-only access to the CMS.' },
] as const;

export type RoleKey = (typeof ROLE_DEFINITIONS)[number]['key'];

export type Permission =
  | 'users:manage'
  | 'content:read'
  | 'content:write'
  | 'content:publish'
  // Messages and forms sent in through the public website. Kept separate from content:* because
  // some of it is sensitive (whistleblower reports, later steps), so viewers get none of it.
  | 'submissions:read'
  | 'submissions:manage';

export const ROLE_PERMISSIONS: Record<RoleKey, Permission[]> = {
  admin: ['users:manage', 'content:read', 'content:write', 'content:publish', 'submissions:read', 'submissions:manage'],
  editor: ['content:read', 'content:write', 'content:publish', 'submissions:read', 'submissions:manage'],
  viewer: ['content:read'],
};

// Higher number = more powerful. Used so nobody can hand out a role above their own.
export const ROLE_RANK: Record<RoleKey, number> = {
  admin: 3,
  editor: 2,
  viewer: 1,
};

export function isRoleKey(value: string): value is RoleKey {
  return value in ROLE_RANK;
}

export function permissionsFor(role: string): Permission[] {
  return ROLE_PERMISSIONS[role as RoleKey] ?? [];
}

export function hasPermission(role: string, permission: Permission): boolean {
  return permissionsFor(role).includes(permission);
}

// May someone with `actorRole` give (or manage someone who has) `targetRole`?
export function canAssignRole(actorRole: string, targetRole: string): boolean {
  if (!isRoleKey(actorRole) || !isRoleKey(targetRole)) return false;
  return ROLE_RANK[targetRole] <= ROLE_RANK[actorRole];
}
