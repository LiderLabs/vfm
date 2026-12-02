// Loads .env and validates it. MUST be the first import in every entry point,
// because the Clerk SDK reads its keys from process.env when it is imported.
import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  CLERK_PUBLISHABLE_KEY: z.string().startsWith('pk_', 'must start with pk_'),
  CLERK_SECRET_KEY: z.string().startsWith('sk_', 'must start with sk_'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  SEED_DEFAULT_PASSWORD: z.string().optional(),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean),
};
