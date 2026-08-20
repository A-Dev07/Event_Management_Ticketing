# EventHub client
# `development` runs the Vite dev server for docker-compose.
# `production` builds static files and serves them via nginx — used only if
# you self-host; Vercel builds from source and ignores this file.

# ── development ─────────────────────────────────────────────
FROM node:20-alpine AS development
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 5173
# --host is required or Vite binds to 127.0.0.1 inside the container and the
# published port appears dead from the host.
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

# ── build ───────────────────────────────────────────────────
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Vite inlines VITE_* at build time, so the API URL must be present here —
# setting it at container runtime has no effect.
#
# Docker's linter flags the Stripe key as a secret in an ARG. It isn't: a
# *publishable* key is designed to be public and ships in the JS bundle either
# way. The secret key never appears here — it lives only on the server.
# hadolint ignore=SecretsUsedInArgOrEnv
ARG VITE_API_URL
ARG VITE_STRIPE_PUBLISHABLE_KEY
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_STRIPE_PUBLISHABLE_KEY=$VITE_STRIPE_PUBLISHABLE_KEY
RUN npm run build

# ── production ──────────────────────────────────────────────
FROM nginx:alpine AS production
COPY --from=build /app/dist /usr/share/nginx/html
# SPA fallback: every unknown path must serve index.html or a hard refresh
# on /events/123 returns a 404 from nginx.
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
