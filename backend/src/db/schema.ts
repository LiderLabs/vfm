// Database schema (the "SQLAlchemy models" of this project).
// Passwords are NOT stored here. Clerk owns credentials; we store profile, role and audit data.
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';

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

// ---------------------------------------------------------------------------
// Website content (homepage + informational destination pages)
// ---------------------------------------------------------------------------

// Hero carousel. `position` is the display order (0 = first slide).
// Column names mirror the frontend mock (headline1/headline2/btnText/btnLink/bgImage) so the
// frontend only has to swap its data source.
export const homepageSlides = pgTable('homepage_slides', {
  id: uuid('id').primaryKey().defaultRandom(),
  position: integer('position').notNull(),
  headline1: text('headline1').notNull(), // shown in white
  headline2: text('headline2').notNull().default(''), // shown in gold
  subheadline: text('subheadline').notNull().default(''),
  btnText: text('btn_text').notNull(),
  btnLink: text('btn_link').notNull(), // internal path, e.g. '/about' or '/pages/mandate'
  bgImage: text('bg_image').notNull(), // URL or site-relative path. Never base64.
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// The scrolling statistics strip at the bottom of the hero.
export const homepageStats = pgTable('homepage_stats', {
  id: uuid('id').primaryKey().defaultRandom(),
  position: integer('position').notNull(),
  label: text('label').notNull(),
  value: text('value').notNull(), // free text on purpose: "1,245", "GH₵ 250M+"
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// The "public action" tiles under the hero.
export const homepageActions = pgTable('homepage_actions', {
  id: uuid('id').primaryKey().defaultRandom(),
  position: integer('position').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  link: text('link').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// One row per informational destination page. The set is fixed (seeded), editors change content only.
export const pages = pgTable(
  'pages',
  {
    slug: text('slug').primaryKey(), // e.g. 'mandate'
    title: text('title').notNull(),
    summary: text('summary').notNull().default(''), // one or two lines for cards / meta description
    body: text('body').notNull().default(''), // Markdown
    heroImage: text('hero_image'), // URL or site-relative path, optional
    position: integer('position').notNull().default(0), // order in menus and lists
    status: text('status').notNull().default('draft'), // 'draft' | 'published'
    publishedAt: timestamp('published_at', { withTimezone: true }),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('pages_status_position_idx').on(t.status, t.position)],
);

export type PageRow = typeof pages.$inferSelect;

// ---------------------------------------------------------------------------
// Messages from the public website
// ---------------------------------------------------------------------------

// One row per message sent through the /contact form. Staff read these in the CMS inbox and move
// them through: new -> in_progress -> resolved (or spam). Nothing is ever deleted from the CMS.
export const contactMessages = pgTable(
  'contact_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    department: text('department').notNull(),
    message: text('message').notNull(),
    status: text('status').notNull().default('new'), // 'new' | 'in_progress' | 'resolved' | 'spam'
    handledBy: uuid('handled_by').references(() => users.id, { onDelete: 'set null' }), // last staff member to change the status
    handledAt: timestamp('handled_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('contact_messages_status_created_idx').on(t.status, t.createdAt)],
);

export type ContactMessageRow = typeof contactMessages.$inferSelect;
