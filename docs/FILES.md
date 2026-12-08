# Files

A guide to what each file in the repository is for. The project is a pnpm workspace with two apps and three
packages. See `README.md` for the overall design and `docs/ENVIRONMENT.md` for tooling and dependencies. `docs/FLOW.md` follows one request through the pieces.

## How the pieces fit

```
apps/web  --(type-only import of AppRouter)-->  apps/api  -->  packages/core  -->  packages/shared
 browser                                          server        plain logic         schemas and types
    |                                                              ^
    +--(imports applyMove, the one function it shares)-------------+

apps/api  -->  packages/db  -->  packages/core  (the repository interface)  and  packages/shared
                SQLite storage
```

- `packages/shared` defines the data shapes once, as zod schemas, and infers the TypeScript types from them.
- `packages/core` holds the logic and domain errors. It knows nothing about HTTP.
- `packages/db` stores work items in SQLite, behind `core`'s `WorkItemRepository` interface.
- `apps/api` exposes `core` over the network with Fastify and tRPC.
- `apps/web` is the React app. It imports only the _type_ of the API's router, so nothing server-side
  reaches the browser. It also uses `core` for one thing: `applyMove`, so the screen shows a dragged card
  with the same rules the server will apply.

Each package has an `index.ts` that is its public entry point (the `exports` field in its `package.json`
points at it). Other packages may import only what `index.ts` re-exports. There is one exception, for tests:
`core` also exports `@personalkanban/core/repository-contract`, so `db` can run the repository contract.

In each workspace, `src/` holds only app code. Tests, test helpers and the repository contract live in a
`test/` folder beside it, which mirrors the folders inside `src/`.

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
| `.env.example`             | Template for your local `.env` (`HOST`, `PORT`, `LOG_LEVEL`, `DATABASE_URL`)             |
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

| File                             | Purpose                                                             |
| -------------------------------- | ------------------------------------------------------------------- |
| `package.json`                   | Package manifest                                                    |
| `tsconfig.json`                  | Extends the base config; includes `src` and `test`                  |
| `src/index.ts`                   | Public entry point; re-exports the schemas, types and `assertNever` |
| `src/schemas/hello.ts`           | Zod schemas and inferred types for the `greet` input and output     |
| `src/schemas/user.ts`            | The branded `UserId` type                                           |
| `src/schemas/work-item.ts`       | Work item schema definitions                                        |
| `src/assert-never.ts`            | Helper that makes a `switch` fail to compile when a case is missing |
| `test/test-helpers.ts`           | Test case helper functions                                          |
| `test/schemas.test.ts`           | Tests for the schemas                                               |
| `test/schemas/user.test.ts`      | User tests                                                          |
| `test/schemas/work-item.test.ts` | Work item schema tests                                              |

## packages/core

| File                                                                                                                                                                                   | Purpose                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`                                                                                                                                                                         | Package manifest; also exports the repository contract as `./repository-contract`                                                                                                                                                                                                                         |
| `tsconfig.json`                                                                                                                                                                        | Extends the base config; includes `src` and `test`                                                                                                                                                                                                                                                        |
| `src/deps.ts`                                                                                                                                                                          | What the work-item service is handed: `Clock`, `IdGenerator` and `WorkItemDeps`                                                                                                                                                                                                                           |
| `src/index.ts`                                                                                                                                                                         | Public entry point; re-exports the errors, `greet`, the dependency types, the repository and the service                                                                                                                                                                                                  |
| `src/hello.ts`                                                                                                                                                                         | The `greet` function; takes a clock so tests can control time                                                                                                                                                                                                                                             |
| `src/errors.ts`                                                                                                                                                                        | `DomainError` and its subclasses (`NotFoundError`, `ForbiddenError`, `ValidationError`, `ConflictError`)                                                                                                                                                                                                  |
| `src/work-item-repository.ts`                                                                                                                                                          | The `WorkItemRepository` interface: the storage operations that every implementation must provide                                                                                                                                                                                                         |
| `src/in-memory-work-item-repository.ts`                                                                                                                                                | The in-memory `WorkItemRepository`, backed by a `Map`; hands out copies, never reuses a board number                                                                                                                                                                                                      |
| `src/reorder.ts`                                                                                                                                                                       | `applyMove(board, move)`: the board as it will look after a move, used by the service and by the web app; built on `insertAt(column, item, index)` and `removeFrom(column, id)`, which put an item into a column or take one out and renumber the positions. All pure: they change nothing they are given |
| `src/work-item-service.ts`                                                                                                                                                             | `createWorkItemService(deps)`: `getBoard` (items grouped by state), `listArchived` (newest first), `createWorkItem`, `updateWorkItem`, `moveWorkItem`, `archiveWorkItem`, `restoreWorkItem` and `deleteWorkItem` (archived items only). The writes run one at a time                                      |
| `src/task-queue.ts`                                                                                                                                                                    | `createTaskQueue()`: runs the tasks given to it one at a time, in order; one that fails does not stop the next. Used by the service; not exported from the package                                                                                                                                        |
| `test/task-queue.test.ts`                                                                                                                                                              | Tests for the queue: order, carrying on after a failure, each caller getting its own result                                                                                                                                                                                                               |
| `test/work-item-service.concurrency.test.ts`                                                                                                                                           | Writes started together must give the same outcomes and board as the same writes made one after another                                                                                                                                                                                                   |
| `test/hello.test.ts`                                                                                                                                                                   | Tests for `greet`                                                                                                                                                                                                                                                                                         |
| `test/work-item-repository.contract-test.ts`                                                                                                                                           | `describeWorkItemRepository(name, makeRepository)`: the shared tests every repository implementation must pass; not run on its own                                                                                                                                                                        |
| `test/in-memory-work-item-repository.test.ts`                                                                                                                                          | Runs the repository contract against the in-memory implementation                                                                                                                                                                                                                                         |
| `test/test-fixtures.ts`                                                                                                                                                                | Test-only helpers: `makeWorkItem`, `itemAt`, `withoutColumns`, `fillBoardWithItems`, a counting id generator, a fixed clock and `makeTestService` (repository, service and a movable clock); imported as `th`                                                                                             |
| `test/reorder.test.ts`                                                                                                                                                                 | Tests for `insertAt`                                                                                                                                                                                                                                                                                      |
| `test/reorder.apply-move.test.ts`                                                                                                                                                      | Tests for `applyMove`, on a ready-made board: within a column, to another column, into an empty one, past the end, to its own place, an unknown id                                                                                                                                                        |
| `test/work-item-service.get-board.test.ts`, `.create.test.ts`, `.update.test.ts`, `.move.test.ts`, `.archive.test.ts`, `.restore.test.ts`, `.list-archived.test.ts`, `.delete.test.ts` | Tests for the service, one file per operation, each built from `makeTestService()`                                                                                                                                                                                                                        |

## packages/db

| File                                       | Purpose                                                                                                                    |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `package.json`                             | Package manifest; depends on `core`, `shared`, `kysely` and `better-sqlite3`                                               |
| `tsconfig.json`                            | Extends the base config; includes `src`, `test` and Node types                                                             |
| `src/index.ts`                             | Public entry point; re-exports `openDatabase`, `migrateToLatest`, the repository and the database types                    |
| `src/database.ts`                          | The `Database` table types and `openDatabase(filename)`: Kysely over better-sqlite3, mapping camelCase names to snake_case |
| `src/migrate.ts`                           | `migrateToLatest(db)`: runs the migrations the database has not had yet, listed here by name                               |
| `src/migrations/001-create-tables.ts`      | Creates `work_items` and the one-row `board_counter`                                                                       |
| `src/sqlite-work-item-repository.ts`       | `SqliteWorkItemRepository`: the repository interface over those tables; parses every row it reads                          |
| `test/migrations.test.ts`                  | Tests for the migrations: tables, columns, constraints and running twice                                                   |
| `test/sqlite-work-item-repository.test.ts` | Runs the repository contract on `:memory:`, plus rollback, damaged rows and reopening a file                               |
| `test/test-fixtures.ts`                    | Test-only helper `makeWorkItem(overrides)`; imported as `th`                                                               |

## apps/api

| File                                                                                                                                                                         | Purpose                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`                                                                                                                                                               | Package manifest and the `dev`, `start` and `test` scripts                                                                                                                                                                                                                                                                                            |
| `tsconfig.json`                                                                                                                                                              | Extends the base config; includes `src`, `test` and Node types                                                                                                                                                                                                                                                                                        |
| `src/main.ts`                                                                                                                                                                | Starts the server: reads the environment, builds the server on the database file, listens                                                                                                                                                                                                                                                             |
| `src/env.ts`                                                                                                                                                                 | Validates `HOST`, `PORT`, `LOG_LEVEL` and `DATABASE_URL` with zod; `databaseFile(url)` gives the file that URL names                                                                                                                                                                                                                                  |
| `src/server.ts`                                                                                                                                                              | Builds the Fastify app: a `/health` route and tRPC mounted at `/trpc`. Takes a database file (in memory if left out) or, for tests, a ready service; closes the database with the app                                                                                                                                                                 |
| `src/composition.ts`                                                                                                                                                         | The composition root: `createAppServices(file)` opens and migrates the database and builds the work-item service on the SQLite repository, with a real clock and id generator                                                                                                                                                                         |
| `src/router.ts`                                                                                                                                                              | Mounts the `hello` and `workItem` routers and exports the `AppRouter` type                                                                                                                                                                                                                                                                            |
| `src/work-item-router.ts`                                                                                                                                                    | The `workItem` router: `board`, `archived` (queries) and `create`, `update`, `move`, `archive`, `restore`, `delete` (mutations), each a one-line call into the service                                                                                                                                                                                |
| `src/trpc.ts`                                                                                                                                                                | tRPC setup, plus middleware that converts domain errors to tRPC error codes                                                                                                                                                                                                                                                                           |
| `src/context.ts`                                                                                                                                                             | The type of per-request data: `userId` (always undefined until auth exists) and the `workItems` service                                                                                                                                                                                                                                               |
| `src/fastify-context.ts`                                                                                                                                                     | `makeCreateContext(workItems)`: returns the function that builds that context for each request                                                                                                                                                                                                                                                        |
| `src/errors.ts`                                                                                                                                                              | Maps each `DomainError` code to a tRPC code, ending in `assertNever`                                                                                                                                                                                                                                                                                  |
| `src/index.ts`                                                                                                                                                               | Type-only export of `AppRouter`, which the web app imports                                                                                                                                                                                                                                                                                            |
| `test/errors.test.ts`                                                                                                                                                        | Tests for the error mapping                                                                                                                                                                                                                                                                                                                           |
| `test/env.test.ts`                                                                                                                                                           | Tests for `loadEnv` and `databaseFile`                                                                                                                                                                                                                                                                                                                |
| `test/server.test.ts`                                                                                                                                                        | Tests for the server, including a work-item call through the real wiring and a restart on a database file                                                                                                                                                                                                                                             |
| `test/test-fixtures.ts`                                                                                                                                                      | Test-only helpers: `makeTestService` (an in-memory service), `makeTestApp` (a server and a movable clock), `createItem`, `updateItem`, `moveItem`, `archiveItem`, `restoreItem`, `deleteItem`, `getBoard`, `getArchived`, `fillBoardWithItems`, `itemAt`, `REJECTED_ID_CASES`, `expectEmptyBoard`, `resultData`, `validationIssues`; imported as `th` |
| `test/work-item-router.board.test.ts`, `.create.test.ts`, `.update.test.ts`, `.move.test.ts`, `.archive.test.ts`, `.restore.test.ts`, `.delete.test.ts`, `.archived.test.ts` | Tests for the `workItem` router over HTTP, one file per procedure, a fresh server and controllable clock per test                                                                                                                                                                                                                                     |

Note: `packages/core/src/errors.ts` defines the error classes; `apps/api/src/errors.ts` converts them to
transport codes. They are different files with different jobs.

## apps/web

| File                                | Purpose                                                                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`                      | Package manifest and the `dev`, `build`, `typecheck` and `test` scripts                                                                           |
| `tsconfig.json`                     | Extends the base config; adds DOM types and JSX; includes `src`, `test` and the Vite config                                                       |
| `index.html`                        | The page shell; loads `src/main.tsx`                                                                                                              |
| `vite.config.ts`                    | Dev server settings, including the `/trpc` proxy to the API on port 3000                                                                          |
| `src/main.tsx`                      | Starts React and sets up the query and tRPC providers                                                                                             |
| `src/trpc.ts`                       | Creates the typed tRPC client from `AppRouter`                                                                                                    |
| `src/App.tsx`                       | The only screen: the Board and Archive tabs                                                                                                       |
| `src/ArchivePage.tsx`               | The Archive tab: loads `workItem.archived` and lists an `ArchivedItemRow` for each item                                                           |
| `src/ArchivedItemRow.tsx`           | One archived item: number, title and column, with Restore, and Delete behind a confirm step                                                       |
| `src/item-name.ts`                  | `itemName(item)`: how an item is named on screen, such as `PK-3`                                                                                  |
| `src/Board.tsx`                     | Loads `workItem.board` and shows one droppable column per state, with a `WorkItemCard` for each item; turns a drop into a move                    |
| `src/WorkItemCard.tsx`              | One draggable item: number, drag handle, title and notes, plus Edit, up and down buttons, a column select and Archive                             |
| `src/drop-to-move.ts`               | `dropToMove(drop)`: turns the drag library's drop result into the move to send, or `undefined` when there is nothing to send                      |
| `src/use-move-work-item.ts`         | `useMoveWorkItem()`: the `workItem.move` mutation, which shows the move at once with `applyMove`, goes back if the server refuses, then refreshes |
| `src/EditItemForm.tsx`              | The card's edit mode: title and notes, Save and Cancel; calls `workItem.update`                                                                   |
| `src/AddItemForm.tsx`               | Title input and column select; checks them, calls `workItem.create`, then refreshes the board                                                     |
| `src/use-refresh-work-items.ts`     | `useRefreshWorkItems()`: returns the function that marks the board and the archive stale after a change                                           |
| `src/parse-edit-item-form.ts`       | Turns the edit form's strings into the changes for `workItem.update` or one friendly message                                                      |
| `src/form-messages.ts`              | The validation messages both form parsers show                                                                                                    |
| `src/column-labels.ts`              | The display name for each state; a `Record` over every state, so a new state needs a label                                                        |
| `src/parse-add-item-form.ts`        | Turns the form's raw strings into a `CreateWorkItemInput` or one friendly message                                                                 |
| `test/parse-add-item-form.test.ts`  | Tests for that function (plain Vitest; the components have no tests yet)                                                                          |
| `test/parse-edit-item-form.test.ts` | Tests for `parseEditItemForm`                                                                                                                     |
| `test/drop-to-move.test.ts`         | Tests for `dropToMove`: outside every column, back where it started, each kind of move, an unknown column, an empty id                            |

## Keeping this file current

This file is written by hand. When you add, rename or delete a file, update the matching table.
