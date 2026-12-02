import type { Request } from 'express';
import { desc, eq } from 'drizzle-orm';
import { clerkClient } from '@clerk/express';
import { db } from '../db/client.js';
import { users, type User } from '../db/schema.js';
import { canAssignRole, type RoleKey } from '../auth/permissions.js';
import { recordAudit } from '../auth/audit.js';
import { HttpError } from '../lib/http-error.js';

export interface CreateUserInput {
    email: string;
    firstName: string;
    lastName: string;
    role: RoleKey;
    password?: string; // optional: if omitted the person sets one via "Forgot password"
}

export interface UpdateUserInput {
    role?: RoleKey;
    firstName?: string;
    lastName?: string;
}

// What the API returns about a user. Never includes Clerk ids or anything secret.
export function toDto(u: User) {
    return {
        id: u.id,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        role: u.roleKey,
        isActive: u.isActive,
        createdBy: u.createdBy,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
    };
}

// ---------- scope: who is in this admin's subtree? ----------

function subtreeIds(actorId: string, all: User[]): Set<string> {
    const childrenOf = new Map<string, string[]>();
    for (const u of all) {
        if (!u.createdBy) continue;
        const list = childrenOf.get(u.createdBy) ?? [];
        list.push(u.id);
        childrenOf.set(u.createdBy, list);
    }

    const found = new Set<string>();
    const queue = [...(childrenOf.get(actorId) ?? [])];
    while (queue.length > 0) {
        const id = queue.pop()!;
        if (found.has(id) || id === actorId) continue; // the guard also protects against bad data cycles
        found.add(id);
        queue.push(...(childrenOf.get(id) ?? []));
    }
    return found;
}

export async function listManageable(actor: User): Promise<User[]> {
    const all = await db.select().from(users).orderBy(desc(users.updatedAt), desc(users.createdAt)); // newest or most recently changed first
    const ids = subtreeIds(actor.id, all);
    return all.filter((u) => ids.has(u.id));
}

// "Not found" covers both a missing user and one outside the admin's subtree,
// so the API never reveals who exists outside their scope.
async function getManageable(actor: User, targetId: string): Promise<User> {
    const target = (await listManageable(actor)).find((u) => u.id === targetId);
    if (!target) throw new HttpError(404, 'not_found', 'User not found.');
    return target;
}

export async function getManagedUser(actor: User, targetId: string): Promise<User> {
    return getManageable(actor, targetId);
}

function assertNotSelf(actor: User, targetId: string) {
    if (actor.id === targetId) {
        throw new HttpError(400, 'cannot_modify_self', 'You cannot change your own role or status.');
    }
}

function assertWithinReach(actor: User, target: User) {
    if (!canAssignRole(actor.roleKey, target.roleKey)) {
        throw new HttpError(403, 'above_your_role', 'You cannot manage a user with a higher role than yours.');
    }
}

// ---------- create ----------

export async function createManagedUser(actor: User, input: CreateUserInput, req: Request): Promise<User> {
    if (!canAssignRole(actor.roleKey, input.role)) {
        throw new HttpError(403, 'role_not_assignable', 'You cannot assign a role higher than your own.');
    }

    const email = input.email.trim().toLowerCase();

    const [duplicate] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (duplicate) throw new HttpError(409, 'email_in_use', 'A user with this email already exists.');

    // Reuse a Clerk account that already exists for this email (for example from an earlier
    // half-finished attempt), otherwise create one.
    let clerkUser = (await clerkClient.users.getUserList({ emailAddress: [email] })).data[0];
    const clerkAccount = clerkUser ? 'existing' : 'created';

    if (!clerkUser) {
        try {
            clerkUser = await clerkClient.users.createUser({
                emailAddress: [email],
                firstName: input.firstName,
                lastName: input.lastName,
                ...(input.password ? { password: input.password } : { skipPasswordRequirement: true }),
            });
        } catch (err: any) {
            const detail = err?.errors?.map((e: any) => e.longMessage ?? e.message).join('; ') ?? err?.message;
            throw new HttpError(422, 'identity_provider_error', `Could not create the account: ${detail}`);
        }
    }

    let row: User;
    try {
        [row] = await db
            .insert(users)
            .values({
                clerkUserId: clerkUser.id,
                email,
                firstName: input.firstName,
                lastName: input.lastName,
                roleKey: input.role,
                createdBy: actor.id,
            })
            .returning();
    } catch (err: any) {
        const code = err?.code ?? err?.cause?.code;
        if (code === '23505') throw new HttpError(409, 'already_exists', 'This person already has an account.');
        throw err;
    }

    await recordAudit({
        action: 'user.created',
        userId: actor.id,
        clerkUserId: actor.clerkUserId,
        req,
        metadata: { targetUserId: row.id, targetEmail: email, role: input.role, clerkAccount },
    });

    return row;
}

// ---------- update ----------

export async function updateManagedUser(
    actor: User,
    targetId: string,
    patch: UpdateUserInput,
    req: Request,
): Promise<User> {
    assertNotSelf(actor, targetId);
    const target = await getManageable(actor, targetId);
    assertWithinReach(actor, target);

    const roleChanged = patch.role !== undefined && patch.role !== target.roleKey;
    if (roleChanged && !canAssignRole(actor.roleKey, patch.role!)) {
        throw new HttpError(403, 'role_not_assignable', 'You cannot assign a role higher than your own.');
    }

    const changedNames: string[] = [];
    if (patch.firstName !== undefined && patch.firstName !== target.firstName) changedNames.push('firstName');
    if (patch.lastName !== undefined && patch.lastName !== target.lastName) changedNames.push('lastName');

    if (!roleChanged && changedNames.length === 0) return target; // nothing to do

    const [row] = await db
        .update(users)
        .set({
            updatedAt: new Date(),
            ...(roleChanged ? { roleKey: patch.role! } : {}),
            ...(changedNames.includes('firstName') ? { firstName: patch.firstName } : {}),
            ...(changedNames.includes('lastName') ? { lastName: patch.lastName } : {}),
        })
        .where(eq(users.id, target.id))
        .returning();

    if (roleChanged) {
        await recordAudit({
            action: 'user.role_changed',
            userId: actor.id,
            clerkUserId: actor.clerkUserId,
            req,
            metadata: { targetUserId: target.id, targetEmail: target.email, from: target.roleKey, to: patch.role },
        });
    }
    if (changedNames.length > 0) {
        await recordAudit({
            action: 'user.updated',
            userId: actor.id,
            clerkUserId: actor.clerkUserId,
            req,
            metadata: { targetUserId: target.id, targetEmail: target.email, fields: changedNames },
        });
    }

    return row;
}

export async function setUserActive(actor: User, targetId: string, active: boolean, req: Request): Promise<User> {
    assertNotSelf(actor, targetId);
    const target = await getManageable(actor, targetId);
    assertWithinReach(actor, target);

    if (target.isActive === active) return target; // already in that state

    const [row] = await db
        .update(users)
        .set({ isActive: active, updatedAt: new Date() })
        .where(eq(users.id, target.id))
        .returning();

    await recordAudit({
        action: active ? 'user.reactivated' : 'user.deactivated',
        userId: actor.id,
        clerkUserId: actor.clerkUserId,
        req,
        metadata: { targetUserId: target.id, targetEmail: target.email },
    });

    return row;
}