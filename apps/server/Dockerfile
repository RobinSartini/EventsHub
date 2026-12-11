# Production image for the EventsHub server.
# Build from the repository root so workspace packages resolve:
#   docker build -f apps/server/Dockerfile .

FROM oven/bun:1.3.14 AS base
WORKDIR /app

FROM base AS builder
# The install below runs prisma generate, and prisma.config.ts reads DATABASE_URL.
# Generating the client does not connect to the database, so a placeholder is enough.
# It exists only in this stage; the server reads the real value at run time.
ARG DATABASE_URL="postgresql://build:build@localhost:5432/build"
COPY . .
# Git hook setup needs git, which the image does not have.
RUN bun pm pkg delete scripts.prepare
RUN if [ -f bun.lock ]; then bun install --frozen-lockfile; else bun install; fi
RUN bun run --filter server build

# Production dependencies of the server workspace, without dev dependencies.
FROM base AS deps
COPY . .
# The workspaces' own install scripts (Git hook setup, prisma generate) need dev tools
# that this stage leaves out. The builder stage already ran them, and the runner takes
# what they produced from there, so drop them here. Dependencies keep their install
# scripts, so native modules still build.
RUN bun -e 'const fs = require("fs"); \
  const dirs = ["apps", "packages"].filter((root) => fs.existsSync(root)) \
    .flatMap((root) => fs.readdirSync(root).map((name) => root + "/" + name)); \
  for (const dir of [".", ...dirs]) { \
    const file = dir + "/package.json"; \
    if (!fs.existsSync(file)) continue; \
    const pkg = JSON.parse(fs.readFileSync(file, "utf8")); \
    for (const name of ["preinstall", "install", "postinstall", "preprepare", "prepare", "postprepare"]) delete pkg.scripts?.[name]; \
    fs.writeFileSync(file, JSON.stringify(pkg, null, 2)); \
  }'
RUN if [ -f bun.lock ]; then bun install --production --omit=peer --frozen-lockfile --filter server; else bun install --production --omit=peer --filter server; fi
# Hoisting package managers may leave this empty; the runner copies it either way.
RUN mkdir -p apps/server/node_modules

FROM oven/bun:1.3.14-slim AS runner
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/server/node_modules ./apps/server/node_modules
COPY --from=builder /app/apps/server/package.json ./apps/server/package.json
COPY --from=builder /app/apps/server/dist ./apps/server/dist
COPY --from=builder /app/contrat ./contrat
WORKDIR /app/apps/server
USER bun
EXPOSE 3000
CMD ["bun", "run", "dist/index.mjs"]
