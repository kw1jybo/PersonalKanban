# One image with the API and the built web app. The Node major matches .nvmrc.
FROM node:22-bookworm-slim AS source
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app
# Downloads the packages in their own layer, so a code change does not download them again.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# The folder it makes is removed: each stage below installs its own set from the downloaded packages.
RUN pnpm fetch && rm -rf node_modules
COPY . .

FROM source AS web
RUN pnpm install --offline --frozen-lockfile && pnpm --filter @personalkanban/web build

# Only what the API needs to run. There is no compile step: tsx runs the TypeScript.
FROM source AS api
RUN pnpm install --offline --frozen-lockfile --prod --filter "@personalkanban/api..."

FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    DATABASE_URL=file:/data/kanban.db \
    WEB_DIR=apps/web/dist
WORKDIR /app
COPY --from=api /app ./
COPY --from=web /app/apps/web/dist apps/web/dist
# Made here so that a new volume takes this owner, and the server need not run as root.
RUN mkdir /data && chown node:node /data
VOLUME /data
USER node
WORKDIR /app/apps/api
EXPOSE 3000
HEALTHCHECK --interval=60s --timeout=5s --start-period=30s --start-interval=2s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/health').then((res) => process.exit(res.ok ? 0 : 1), () => process.exit(1))"]
# Node itself, not a package manager, so that a stop request reaches the server.
CMD ["node", "--import", "tsx", "src/main.ts"]
