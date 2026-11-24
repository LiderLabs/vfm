// THE single place that defines roles and what they may do.
// When the officials tell us their real requirements, this is the file we edit.

export const ROLE_DEFINITIONS = [
  { key: 'super_admin', label: 'Super Admin', description: 'Full access, including user and role management.' },
  { key: 'editor', label: 'Editor', description: 'Create, edit and publish website content.' },
  { key: 'viewer', label: 'Viewer', description: 'Read-only access to the CMS.' },
] as const;

export type RoleKey = (typeof ROLE_DEFINITIONS)[number]['key'];

export type Permission = 'users:manage' | 'content:read' | 'content:write' | 'content:publish';

export const ROLE_PERMISSIONS: Record<RoleKey, Permission[]> = {
  super_admin: ['users:manage', 'content:read', 'content:write', 'content:publish'],
  editor: ['content:read', 'content:write', 'content:publish'],
  viewer: ['content:read'],
};

export function permissionsFor(role: string): Permission[] {
  return ROLE_PERMISSIONS[role as RoleKey] ?? [];
}

export function hasPermission(role: string, permission: Permission): boolean {
  return permissionsFor(role).includes(permission);
}
