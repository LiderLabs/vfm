import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

// drizzle-kit is the "Alembic" side: it reads our schema and generates/applies SQL migrations.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL! },
});
