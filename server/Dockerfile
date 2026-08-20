# EventHub API
# Multi-stage: `development` is used by docker-compose (hot reload via bind
# mount); `production` is the lean image deployed to Render.

# ── base ────────────────────────────────────────────────────
FROM node:20-alpine AS base
WORKDIR /app
# dumb-init makes PID 1 forward SIGTERM properly, so the graceful-shutdown
# handler in server.js actually runs when the container is replaced.
RUN apk add --no-cache dumb-init

# ── development ─────────────────────────────────────────────
FROM base AS development
ENV NODE_ENV=development
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 5000
CMD ["dumb-init", "node", "--watch", "server.js"]

# ── production ──────────────────────────────────────────────
FROM base AS production
ENV NODE_ENV=production
COPY package*.json ./
# `npm ci` respects the lockfile exactly; --omit=dev drops nodemon/eslint.
RUN npm ci --omit=dev && npm cache clean --force
COPY . .

# Run unprivileged. The node image ships a `node` user for exactly this.
USER node

EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://localhost:5000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["dumb-init", "node", "server.js"]
