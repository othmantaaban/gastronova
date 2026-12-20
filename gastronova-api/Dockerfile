# ───────────── Stage 1: build (TypeScript → .medusa/server) ─────────────
FROM node:24-bookworm-slim AS builder
WORKDIR /app

COPY package.json ./
# RUN npm ci --no-audit --no-fund
RUN npm i

COPY . .
RUN npm run build

# ───────────── Stage 2: runtime (production deps only) ─────────────
FROM node:24-bookworm-slim AS runner
ENV NODE_ENV=production \
    PORT=9000
WORKDIR /app

# `medusa build` emits a self-contained server (own package.json + lockfile) in .medusa/server
COPY --from=builder /app/.medusa/server ./
# RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
RUN npm i --omit=dev --no-audit --no-fund && npm cache clean --force

COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh && chown -R node:node /app

USER node
EXPOSE 9000

HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||9000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
