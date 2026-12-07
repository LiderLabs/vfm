# VFMO website + CMS for Coolify (Dockerfile build pack). Context = the frontend repo root (vfm).
FROM node:22-alpine AS build
WORKDIR /app

# VITE_* values are baked into the files at build time. In Coolify add them as
# Build Variables (not only runtime variables), and rebuild after changing them.
ARG VITE_API_URL
ARG VITE_CLERK_PUBLISHABLE_KEY
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_CLERK_PUBLISHABLE_KEY=$VITE_CLERK_PUBLISHABLE_KEY

COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
