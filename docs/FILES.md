# Files

A guide to what each file in the repository is for. The project is a pnpm workspace with two apps and two
packages. See `README.md` for the overall design and `docs/ENVIRONMENT.md` for tooling and dependencies. `docs/FLOW.md` follows one request through the pieces.

## How the pieces fit

```
apps/web  --(type-only import of AppRouter)-->  apps/api  -->  packages/core  -->  packages/shared
 browser                                          server        plain logic         schemas and types
```

- `packages/shared` defines the data shapes once, as zod schemas, and infers the TypeScript types from them.
- `packages/core` holds the logic and domain errors. It knows nothing about HTTP.
- `apps/api` exposes `core` over the network with Fastify and tRPC.
- `apps/web` is the React app. It imports only the _type_ of the API's router, so nothing server-side
  reaches the browser.

Each package has an `index.ts` that is its public entry point (the `exports` field in its `package.json`
points at it). Other packages may import only what `index.ts` re-exports.

## Root

| File                       | Purpose                                                                                  |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| `package.json`             | Root manifest: scripts (`dev`, `lint`, `test`, `env-doc`...) and shared dev tools        |
| `pnpm-workspace.yaml`      | Declares `apps/*` and `packages/*` as one workspace                                      |
| `pnpm-lock.yaml`           | Exact resolved dependency versions. Generated; never edit by hand                        |
| `tsconfig.base.json`       | Strict TypeScript settings that every package extends                                    |
| `eslint.config.js`         | Lint rules, including the ban on `any`, the exhaustive-switch check and mandatory braces |
| `.prettierrc.json`         | Formatter settings                                                                       |
| `.prettierignore`          | Files the formatter skips (lockfile, the generated environment doc)                      |
| `.nvmrc`                   | The Node version to use                                                                  |
| `.env.example`             | Template for your local `.env` (`HOST`, `PORT`, `LOG_LEVEL`)                             |
| `.gitignore`               | Files git ignores (`node_modules`, `.env`, local databases...)                           |
| `.gitattributes`           | Forces LF line endings, so Prettier agrees on Windows and in CI                          |
| `LICENSE`                  | MIT license                                                                              |
| `README.md`                | Project overview, layout and type-design notes                                           |
| `CLAUDE.md`                | Instructions for Claude working in this repo: commands, rules, workflow                  |
| `.github/workflows/ci.yml` | The checks GitHub runs on every push and pull request                                    |

## docs and scripts

| File                           | Purpose                                                                                 |
| ------------------------------ | --------------------------------------------------------------------------------------- |
| `docs/ENVIRONMENT.md`          | Toolchain, dependencies, environment variables and CI actions. Tables are generated     |
| `docs/dependency-notes.json`   | One-line purpose for each dependency and variable; read by the generator                |
| `docs/PLAN.md`                 | The kanban board plan: decisions, data objects, API, UI and the order of work           |
| `docs/FILES.md`                | This file                                                                               |
| `docs/FLOW.md`                 | How one request travels from the browser through the API, `core` and `shared` and back  |
| `docs/CSHARP-TO-TYPESCRIPT.md` | A reference mapping C# design habits to their TypeScript equivalents in this project    |
| `scripts/env-doc.mjs`          | Regenerates `docs/ENVIRONMENT.md` (`pnpm env-doc`) and checks it (`pnpm env-doc:check`) |

## packages/shared

| File                            | Purpose                                                             |
| ------------------------------- | ------------------------------------------------------------------- |
| `package.json`                  | Package manifest                                                    |
| `tsconfig.json`                 | Extends the base config                                             |
| `src/index.ts`                  | Public entry point; re-exports the schemas, types and `assertNever` |
| `src/test-helpers.ts`           | Test case helper functions                                          |
| `src/schemas/user.test.ts`      | User tests                                                          |
| `src/schemas/hello.ts`          | Zod schemas and inferred types for the `greet` input and output     |
| `src/schemas/user.ts`           | The branded `UserId` type                                           |
| `src/schemas/work-item.ts`      | Work item schema definitions                                        |
| `src/schemas/work-item.test.ts` | Work item schema tests                                              |
| `src/assert-never.ts`           | Helper that makes a `switch` fail to compile when a case is missing |
| `src/schemas.test.ts`           | Tests for the schemas                                               |

## packages/core

| File                                         | Purpose                                                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `package.json`                               | Package manifest                                                                                             |
| `tsconfig.json`                              | Extends the base config                                                                                      |
| `src/deps.ts`                                | What the work-item service is handed: `Clock`, `IdGenerator` and `WorkItemDeps`                              |
| `src/index.ts`                               | Public entry point; re-exports the errors, `greet`, the dependency types, the repository and the service     |
| `src/hello.ts`                               | The `greet` function; takes a clock so tests can control time                                                |
| `src/errors.ts`                              | `DomainError` and its subclasses (`NotFoundError`, `ForbiddenError`, `ValidationError`)                      |
| `src/hello.test.ts`                          | Tests for `greet`                                                                                            |
| `src/work-item-repository.ts`                | The `WorkItemRepository` interface: the storage operations that every implementation must provide            |
| `src/in-memory-work-item-repository.ts`      | The in-memory `WorkItemRepository`, backed by a `Map`; hands out copies, never reuses a board number         |
| `src/work-item-repository.contract-test.ts`  | `describeWorkItemRepository`: the shared tests every repository implementation must pass; not run on its own |
| `src/in-memory-work-item-repository.test.ts` | Runs the repository contract against the in-memory implementation                                            |
| `src/test-fixtures.ts`                       | Test-only helpers: `makeWorkItem`, a counting id generator and a fixed clock; not exported from `index.ts`   |
| `src/work-item-service.ts`                   | `createWorkItemService(deps)`: `getBoard` (items grouped by state) and `createWorkItem`                      |
| `src/work-item-service.test.ts`              | Tests for the service, run against the in-memory repository with a fixed clock and a counting id generator   |

## apps/api

| File                           | Purpose                                                                                                                                  |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`                 | Package manifest and the `dev`, `start` and `test` scripts                                                                               |
| `tsconfig.json`                | Extends the base config; includes `src` and Node types                                                                                   |
| `src/main.ts`                  | Starts the server: reads the environment, builds the server, listens                                                                     |
| `src/env.ts`                   | Validates `HOST`, `PORT` and `LOG_LEVEL` with zod                                                                                        |
| `src/server.ts`                | Builds the Fastify app: a `/health` route and tRPC mounted at `/trpc`; takes an optional work-item service so tests can supply their own |
| `src/composition.ts`           | The composition root: builds the real work-item service (in-memory repository, real clock, real id generator)                            |
| `src/router.ts`                | Mounts the `hello` and `workItem` routers and exports the `AppRouter` type                                                               |
| `src/work-item-router.ts`      | The `workItem` router: `board` (query) and `create` (mutation), each a one-line call into the service                                    |
| `src/trpc.ts`                  | tRPC setup, plus middleware that converts domain errors to tRPC error codes                                                              |
| `src/context.ts`               | The type of per-request data: `userId` (always undefined until auth exists) and the `workItems` service                                  |
| `src/fastify-context.ts`       | `makeCreateContext(workItems)`: returns the function that builds that context for each request                                           |
| `src/errors.ts`                | Maps each `DomainError` code to a tRPC code, ending in `assertNever`                                                                     |
| `src/index.ts`                 | Type-only export of `AppRouter`, which the web app imports                                                                               |
| `src/errors.test.ts`           | Tests for the error mapping                                                                                                              |
| `src/server.test.ts`           | Tests for the server                                                                                                                     |
| `src/work-item-router.test.ts` | Tests for `workItem.board` and `workItem.create` through a real server, one fresh server per test                                        |

Note: `packages/core/src/errors.ts` defines the error classes; `apps/api/src/errors.ts` converts them to
transport codes. They are different files with different jobs.

## apps/web

| File                              | Purpose                                                                                       |
| --------------------------------- | --------------------------------------------------------------------------------------------- |
| `package.json`                    | Package manifest and the `dev`, `build`, `typecheck` and `test` scripts                       |
| `tsconfig.json`                   | Extends the base config; adds DOM types and JSX; includes `src` and the Vite config           |
| `index.html`                      | The page shell; loads `src/main.tsx`                                                          |
| `vite.config.ts`                  | Dev server settings, including the `/trpc` proxy to the API on port 3000                      |
| `src/main.tsx`                    | Starts React and sets up the query and tRPC providers                                         |
| `src/trpc.ts`                     | Creates the typed tRPC client from `AppRouter`                                                |
| `src/App.tsx`                     | The only screen: the add-item form above the board                                            |
| `src/Board.tsx`                   | Loads `workItem.board` and shows one column per state, each card as `PK-n` and the title      |
| `src/AddItemForm.tsx`             | Title input and column select; checks them, calls `workItem.create`, then refreshes the board |
| `src/column-labels.ts`            | The display name for each state; a `Record` over every state, so a new state needs a label    |
| `src/parse-add-item-form.ts`      | Turns the form's raw strings into a `CreateWorkItemInput` or one friendly message             |
| `src/parse-add-item-form.test.ts` | Tests for that function (plain Vitest; the components have no tests yet)                      |

## Keeping this file current

This file is written by hand. When you add, rename or delete a file, update the matching table.
