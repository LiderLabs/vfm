# vfm-api

Backend for the VFMO CMS. Express 5 + TypeScript + Drizzle ORM + Postgres + Clerk.

Clerk owns identity and passwords. Postgres owns profiles, roles, active status and the audit log.
The CMS is invite-only: a Clerk login is not enough, the user must also exist in `users` and be active.

## First-time setup

```bash
# 1. dependencies
npm install express cors helmet zod dotenv pg drizzle-orm @clerk/express
npm install -D typescript tsx drizzle-kit @types/node @types/express @types/cors @types/pg

# 2. environment
cp .env.example .env          # then fill in the two Clerk keys and SEED_DEFAULT_PASSWORD

# 3. database
docker compose up -d
npm run db:generate           # writes SQL migration files into ./drizzle
npm run db:migrate            # applies them

# 4. seed users (edit emails first)
cp seed/users.example.json seed/users.json
npm run seed

# 4b. seed the destination pages (no Clerk keys needed; safe to re-run)
npm run seed:content

# 5. run
npm run dev
curl http://localhost:4000/api/v1/health
```

## Endpoints (all under /api/v1)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | /health | none | API + database status |
| GET | /auth/me | Bearer token | Current user, role, permissions (audits session start) |
| POST | /auth/logout | Bearer token | Records logout in the audit log |
| GET | /public/homepage | none | Homepage content (hero slides, stats, action tiles) |
| GET | /public/pages | none | Published destination pages (no body) |
| GET | /public/pages/:slug | none | One published page (404 for drafts) |
| GET / PUT | /homepage | `content:read` / `content:publish` | Read or replace the homepage (saves go live at once) |
| GET | /pages, /pages/:slug | `content:read` | All pages including drafts |
| PATCH | /pages/:slug | `content:write` | Edit title, summary, body, heroImage |
| POST | /pages/:slug/publish, /unpublish | `content:publish` | Show or hide a page on the public site |

Full request/response shapes for the frontend: `docs/homepage-api.md`.

## Where to change things

- Roles and permissions: `src/auth/permissions.ts`
- Tables: `src/db/schema.ts` (then `npm run db:generate && npm run db:migrate`)
- New routes: add a router in `src/routes/` and mount it in `src/routes/index.ts`
