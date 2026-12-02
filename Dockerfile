# VFMO API for Coolify (Dockerfile build pack). Context = the backend repo root (vfm-cms).
FROM node:22-alpine
WORKDIR /app

# Dev dependencies are kept on purpose: tsc builds the app, and drizzle-kit (migrations) and
# tsx (seed scripts) are needed when the container starts or is opened in Coolify's terminal.
COPY package.json package-lock.json ./
RUN npm ci --include=dev

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD wget -qO- "http://127.0.0.1:${PORT}/api/v1/health" >/dev/null || exit 1

# Apply any new migrations, then start. If a migration fails the container stops and Coolify
# keeps the previous version running.
CMD ["sh", "-c", "npm run db:migrate && npm start"]
