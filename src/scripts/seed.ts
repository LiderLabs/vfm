// Seeds roles + users. Safe to re-run: it never creates duplicates.
// For each user in seed/users.json it (1) finds or creates the account in Clerk,
// then (2) upserts the matching profile row in Postgres.
import { env } from '../config/env.js';
import { readFile } from 'node:fs/promises';
import { clerkClient } from '@clerk/express';
import { db, pool } from '../db/client.js';
import { roles, users } from '../db/schema.js';
import { ROLE_DEFINITIONS } from '../auth/permissions.js';
import { recordAudit } from '../auth/audit.js';

interface SeedUser {
  email: string;
  firstName: string;
  lastName: string;
  role: (typeof ROLE_DEFINITIONS)[number]['key'];
}

async function main() {
  // --- Load seed file ---
  let seedUsers: SeedUser[];
  try {
    seedUsers = JSON.parse(await readFile('seed/users.json', 'utf8'));
  } catch {
    console.error('Could not read seed/users.json. Copy seed/users.example.json to seed/users.json first.');
    process.exit(1);
  }

  const validRoles: string[] = ROLE_DEFINITIONS.map((r) => r.key);
  for (const u of seedUsers) {
    if (!validRoles.includes(u.role)) {
      console.error(`Invalid role "${u.role}" for ${u.email}. Valid roles: ${validRoles.join(', ')}`);
      process.exit(1);
    }
  }

  // --- 1. Roles ---
  for (const r of ROLE_DEFINITIONS) {
    await db
      .insert(roles)
      .values(r)
      .onConflictDoUpdate({ target: roles.key, set: { label: r.label, description: r.description } });
  }
  console.log(`Roles ready: ${validRoles.join(', ')}`);

  // --- 2. Users ---
  for (const u of seedUsers) {
    const email = u.email.trim().toLowerCase();

    // Find in Clerk, or create.
    const existing = await clerkClient.users.getUserList({ emailAddress: [email] });
    let clerkUser = existing.data[0];

    if (!clerkUser) {
      if (!env.SEED_DEFAULT_PASSWORD) {
        console.error('SEED_DEFAULT_PASSWORD is not set in .env, so new Clerk accounts cannot be created.');
        process.exit(1);
      }
      try {
        clerkUser = await clerkClient.users.createUser({
          emailAddress: [email],
          password: env.SEED_DEFAULT_PASSWORD,
          firstName: u.firstName,
          lastName: u.lastName,
        });
        console.log(`Created in Clerk:   ${email}`);
      } catch (err: any) {
        const detail = err?.errors?.map((e: any) => e.longMessage ?? e.message).join('; ') ?? err?.message;
        console.error(`Clerk refused to create ${email}: ${detail}`);
        process.exit(1);
      }
    } else {
      console.log(`Already in Clerk:   ${email}`);
    }

    // Upsert our profile row, linked by Clerk user id.
    const [row] = await db
      .insert(users)
      .values({
        clerkUserId: clerkUser.id,
        email,
        firstName: u.firstName,
        lastName: u.lastName,
        roleKey: u.role,
      })
      .onConflictDoUpdate({
        target: users.clerkUserId,
        set: { email, firstName: u.firstName, lastName: u.lastName, roleKey: u.role, updatedAt: new Date() },
      })
      .returning();

    await recordAudit({
      action: 'user.seeded',
      userId: row.id,
      clerkUserId: clerkUser.id,
      metadata: { role: u.role },
    });
    console.log(`Synced in Postgres: ${email} -> ${u.role}`);
  }

  console.log('Seed complete.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
