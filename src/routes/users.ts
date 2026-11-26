import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, loadUser, requirePermission } from '../auth/middleware.js';
import { canAssignRole, isRoleKey, ROLE_DEFINITIONS, type RoleKey } from '../auth/permissions.js';
import { HttpError } from '../lib/http-error.js';
import {
    createManagedUser,
    getManagedUser,
    listManageable,
    setUserActive,
    toDto,
    updateManagedUser,
} from '../users/service.js';

export const usersRouter = Router();


usersRouter.use(requireAuth, loadUser, requirePermission('users:manage'));

const roleSchema = z.custom<RoleKey>((v) => typeof v === 'string' && isRoleKey(v), 'Unknown role');

const createSchema = z.object({
    email: z.email(),
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().min(1).max(100),
    role: roleSchema,
    password: z.string().min(8).max(128).optional(),
});

const updateSchema = z
    .object({
        role: roleSchema.optional(),
        firstName: z.string().trim().min(1).max(100).optional(),
        lastName: z.string().trim().min(1).max(100).optional(),
    })
    .refine((v) => Object.keys(v).length > 0, 'Nothing to update.');

function parse<T>(schema: z.ZodType<T>, data: unknown): T {
    const result = schema.safeParse(data);
    if (!result.success) {
        const detail = result.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');
        throw new HttpError(400, 'validation_error', detail);
    }
    return result.data;
}

usersRouter.get('/roles', (req, res) => {
    const actor = req.currentUser!;
    res.json(ROLE_DEFINITIONS.filter((r) => canAssignRole(actor.roleKey, r.key)));
});

// Everyone this admin may manage (people they created, directly or indirectly).
usersRouter.get('/', async (req, res) => {
    const list = await listManageable(req.currentUser!);
    res.json(list.map(toDto));
});

usersRouter.get('/:id', async (req, res) => {
    const user = await getManagedUser(req.currentUser!, req.params.id);
    res.json(toDto(user));
});

usersRouter.post('/', async (req, res) => {
    const input = parse(createSchema, req.body);
    const user = await createManagedUser(req.currentUser!, input, req);
    res.status(201).json(toDto(user));
});

usersRouter.patch('/:id', async (req, res) => {
    const patch = parse(updateSchema, req.body);
    const user = await updateManagedUser(req.currentUser!, req.params.id, patch, req);
    res.json(toDto(user));
});

usersRouter.post('/:id/deactivate', async (req, res) => {
    const user = await setUserActive(req.currentUser!, req.params.id, false, req);
    res.json(toDto(user));
});

usersRouter.post('/:id/reactivate', async (req, res) => {
    const user = await setUserActive(req.currentUser!, req.params.id, true, req);
    res.json(toDto(user));
});
