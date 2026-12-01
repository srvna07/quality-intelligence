FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/api/prisma apps/api/prisma
RUN pnpm install --frozen-lockfile --filter @quality-intelligence/api... --ignore-scripts
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @quality-intelligence/shared build \
  && pnpm --filter @quality-intelligence/api exec prisma generate \
  && pnpm --filter @quality-intelligence/api build \
  && cd apps/api \
  && npx tsc prisma/seed.ts --module nodenext --moduleResolution nodenext --target es2022 \
     --esModuleInterop --skipLibCheck --rootDir . --outDir /seed \
  && cd /app \
  && pnpm deploy --filter @quality-intelligence/api --prod /deploy \
  && cp -r apps/api/dist /deploy/dist \
  && cp -r apps/api/prisma /deploy/prisma \
  && cp -r /seed /deploy/seed

FROM base AS runtime
ENV NODE_ENV=production
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 python3-venv openssl ca-certificates libatomic1 \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app/apps/api
COPY --from=build /deploy ./
RUN ./node_modules/.bin/prisma generate
COPY apps/runner /app/apps/runner
RUN python3 -m venv /app/apps/runner/.venv \
  && /app/apps/runner/.venv/bin/pip install --no-cache-dir -r /app/apps/runner/requirements.txt \
  && /app/apps/runner/.venv/bin/python -m playwright install --with-deps chromium \
  && node "$(dirname "$(node -p "require.resolve('playwright-core/package.json', { paths: [require.resolve('@playwright/mcp/package.json')] })")")/cli.js" install chromium
COPY skills /app/skills
COPY apps/api/docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh && mkdir -p /app/storage/runs && chown -R node:node /app/storage
USER node
EXPOSE 6002
ENTRYPOINT ["./docker-entrypoint.sh"]
