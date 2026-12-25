# LAABHA — one always-on Node process serving Next.js + Socket.IO + SQLite.
# node:sqlite needs Node >= 22.5, so the image uses Node 24.
FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Dev deps are needed because `next build` runs TypeScript + Tailwind.
RUN npm ci

FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx next build

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    LAABHA_DB=/app/data/laabha.db
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY package.json package-lock.json next.config.mjs tsconfig.json next-env.d.ts postcss.config.mjs tailwind.config.ts ./
COPY server.mjs engine.mjs db.mjs ./
COPY app ./app
COPY components ./components
COPY lib ./lib
COPY scripts ./scripts
COPY public ./public
RUN mkdir -p /app/data
EXPOSE 3000
# Ensure schema + question bank exist (idempotent), then start the server.
CMD ["sh", "-c", "node scripts/seed.mjs && node server.mjs prod"]
