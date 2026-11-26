// Database schema (the "SQLAlchemy models" of this project).
// Passwords are NOT stored here. Clerk owns credentials; we store profile, role and audit data.
import { boolean, index, jsonb, pgTable, text, timestamp, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';

// Roles are rows, not hardcoded. Adding/renaming a role later is a data change.
export const roles = pgTable('roles', {
  key: text('key').primaryKey(), // e.g. 'admin'
  label: text('label').notNull(),
  description: text('description').notNull().default(''),
});

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  clerkUserId: text('clerk_user_id').notNull().unique(), // the link to Clerk
  email: text('email').notNull().unique(),
  firstName: text('first_name'),
  lastName: text('last_name'),
  roleKey: text('role_key')
    .notNull()
    .references(() => roles.key),
  isActive: boolean('is_active').notNull().default(true), // suspend without deleting
  // Who created this account. Forms the chain admin -> admin -> editor ... that decides
  // who may manage whom. NULL for the first admin (and any seeded account).
  createdBy: uuid('created_by').references((): AnyPgColumn => users.id, { onDelete: 'set null' }),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// Append-only trail of access events (Act 1172, s.27(2)(b): submissions, changes, approvals, access).
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    clerkUserId: text('clerk_user_id'),
    action: text('action').notNull(), // e.g. 'auth.session_start', 'auth.denied', 'user.created'
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('audit_logs_created_at_idx').on(t.createdAt), index('audit_logs_user_idx').on(t.userId)],
);

export type User = typeof users.$inferSelect;
