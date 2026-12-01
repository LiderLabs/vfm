import type { z } from 'zod';
import { HttpError } from './http-error.js';

// Parse request data with a zod schema, or throw a 400 the error handler in app.ts understands.
export function parse<T>(schema: z.ZodType<T>, data: unknown): T {
    const result = schema.safeParse(data);
    if (!result.success) {
        const detail = result.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');
        throw new HttpError(400, 'validation_error', detail);
    }
    return result.data;
}
