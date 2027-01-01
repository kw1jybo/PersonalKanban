# Environment

Everything needed to build, run and test PersonalKanban. The tables below are generated from the code
(`package.json` files, `.nvmrc`, `.env.example`, `apps/api/src/env.ts`, the CI workflow), so they cannot
quietly drift. CI fails if this file is stale or if a dependency or variable has no documented purpose.

## Setup

1. Install the Node version from `.nvmrc` (see Toolchain below).
2. Enable pnpm at the pinned version: `corepack enable`. Corepack reads `packageManager` and installs that pnpm.
3. `pnpm install`
4. `cp .env.example .env`
5. `pnpm dev` starts the API and the web app.

`pnpm-lock.yaml` holds the exact resolved versions. The ranges below are what the code declares.

## Running in Docker

Running the app, as opposed to developing it, needs only Docker with Compose; Node and pnpm are inside the image.
The image uses the `node:22-bookworm-slim` base, whose major version matches `.nvmrc`: change both together. The
image sets `HOST`, `PORT`, `DATABASE_URL` and `WEB_DIR` itself, and `compose.yaml` passes `TRUST_PROXY` in.

## Keeping this file in sync

- Add or change a dependency, environment variable or CI action, then run `pnpm env-doc` to regenerate the tables.
- New dependencies and variables need a one-line purpose in `docs/dependency-notes.json`. `pnpm env-doc:check`
  fails until they have one, and also fails if a note outlives the thing it describes.
- A variable read in `apps/api/src/env.ts` must be set in `.env.example`.
- Only the part between the markers is generated. Edit the rest by hand.

## Requirements

<!-- BEGIN GENERATED: kw1-env-doc -->

### Toolchain

| Tool | Required | Pinned in |
| --- | --- | --- |
| Node.js | >=22.12.0 (`.nvmrc`: 22) | `package.json` engines, `.nvmrc` |
| pnpm | 10.28.0 | `package.json` packageManager |
| TypeScript | ~6.0.3 | `package.json` devDependencies |

### Runtime dependencies

| Package | Range | Used by | Purpose |
| --- | --- | --- | --- |
| `@fastify/cookie` | ^11.1.5 | apps/api | Reads and sets the session cookie in the API. |
| `@fastify/static` | ^11.0.0 | apps/api | Serves the built web app from the API in a deployment. |
| `@fastify/swagger` | ^9.9.6 | apps/api | Builds the OpenAPI description of the REST API from its route schemas. |
| `@fastify/swagger-ui` | ^6.1.5 | apps/api | Serves the page at /api/docs for reading and trying the REST API. |
| `@hello-pangea/dnd` | ^18.0.1 | apps/web | Drag and drop for the board: cards drag within and between columns, with keyboard and touch support. |
| `@kw1/tools-ts` | github:kw1jybo/Kw1ToolsTs#v0.1.0 | apps/api, packages/core, packages/db, packages/shared | Shared sign-in, server basics and tooling (the kw1jybo/Kw1ToolsTs repository). |
| `@tanstack/react-query` | ^5.104.1 | apps/web | Server-state cache for the web app; the tRPC client is built on it. |
| `@trpc/client` | ^11.19.0 | apps/web | Browser-side tRPC client. |
| `@trpc/server` | ^11.19.0 | apps/api, apps/web | tRPC router and procedures on the API. The web app uses it for types only. |
| `@trpc/tanstack-react-query` | ^11.19.0 | apps/web | tRPC integration that exposes procedures as TanStack Query options. |
| `better-sqlite3` | ^13.2.0 | packages/db | SQLite driver for the db package: a synchronous, native binding with prebuilt binaries. |
| `fastify` | ^5.12.10 | apps/api | HTTP server for the API. |
| `fastify-type-provider-zod` | ^7.0.0 | apps/api | Lets REST routes validate, serialize and be typed by zod schemas. |
| `kysely` | ^0.29.9 | packages/db | Type-safe SQL query builder for the db package; the table types come from the shared work-item schema. |
| `openapi-types` | ^12.1.3 | apps/api | OpenAPI type definitions that fastify-type-provider-zod requires. |
| `react` | ^19.3.0 | apps/web | UI library for the web app. |
| `react-dom` | ^19.3.0 | apps/web | React renderer for the browser. |
| `tsx` | ^4.23.15 | apps/api | Runs the TypeScript API directly, in a deployment and (with watch mode) in development. |
| `zod` | ^4.6.7 | apps/api, packages/shared | Runtime schemas; the TypeScript types are inferred from them. |

### Development dependencies

| Package | Range | Used by | Purpose |
| --- | --- | --- | --- |
| `@eslint/js` | ^10.0.1 | root | ESLint's recommended base rules. |
| `@kw1/tools-ts` | github:kw1jybo/Kw1ToolsTs#v0.1.0 | root | Shared sign-in, server basics and tooling (the kw1jybo/Kw1ToolsTs repository). |
| `@types/better-sqlite3` | ^9.6.0 | packages/db | Type definitions for better-sqlite3. |
| `@types/node` | ^22.20.5 | apps/api, packages/db | Node.js type definitions for the API and the db package. |
| `@types/react` | ^19.3.0 | apps/web | React type definitions. |
| `@types/react-dom` | ^19.3.0 | apps/web | React DOM type definitions. |
| `@vitejs/plugin-react` | ^6.1.2 | apps/web | React support (JSX transform, fast refresh) for Vite. |
| `eslint` | ^10.17.0 | root | Linter, run with strict type-checked typescript-eslint rules. |
| `eslint-config-prettier` | ^10.1.8 | root | Turns off ESLint rules that conflict with Prettier. |
| `eslint-plugin-react-hooks` | ^7.1.1 | root | Enforces the rules of hooks in the web app. |
| `globals` | ^17.13.0 | root | Global-variable sets (node, browser) for ESLint. |
| `prettier` | ^3.9.9 | root | Code formatter. |
| `typescript` | ~6.0.3 | root | Compiler used for type checking only (noEmit). Pinned below 6.1 because typescript-eslint does not yet support 7.0. |
| `typescript-eslint` | ^8.79.0 | root | TypeScript parser and rules for ESLint. |
| `vite` | ^8.4.6 | apps/web | Dev server and bundler for the web app. |
| `vitest` | ^5.0.3 | apps/api, apps/web, packages/core, packages/db, packages/shared | Test runner for the API, the web app's plain functions and the packages. |

### Environment variables

| Variable | Default | Status | Purpose |
| --- | --- | --- | --- |
| `HOST` | `127.0.0.1` | in use | Interface the API binds to. |
| `PORT` | `3000` | in use | Port the API listens on. Vite proxies /trpc to it. |
| `LOG_LEVEL` | `info` | in use | Fastify log level: fatal, error, warn, info, debug, trace or silent. |
| `WEB_DIR` | `` | in use | The built web app for the API to serve. Empty in development. |
| `TRUST_PROXY` | `false` | in use | true when a proxy in front sets X-Forwarded-Proto, so HTTPS is recognised. |
| `DATABASE_URL` | `file:./dev.db` | in use | The SQLite database file, as file: and a path (relative to the repository root). Created on first run. |

### CI

Runner: `ubuntu-latest`. Node comes from `.nvmrc`; pnpm from `packageManager`.

- `actions/checkout@v7`
- `pnpm/action-setup@v6`
- `actions/setup-node@v7`
- `actions/checkout@v7`
- `pnpm/action-setup@v6`
- `actions/setup-node@v7`
- `actions/checkout@v7`

<!-- END GENERATED -->
