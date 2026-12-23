# Plan: the kanban board

What the app will do, the data objects it needs, and the order to build it in. Decisions the owner has made
are marked **Decided**. Everything else is a proposed default that can change. See `docs/FLOW.md` for how a
request travels through the code today.

## Scope

- One user, one board. You sign in to see it (milestone 4).
- A board is fixed columns, one per state. Columns are not user-defined.
- Items can be moved freely between any states. There are no transition rules.
- Items can be **archived** (hidden from the board, shown on a separate Archive page) and **deleted**.
- Bills to be paid are tracked on their own **Bills** page, apart from the board (milestone 8). The app only records what has and has not been paid; it never pays anything.

## Decisions

| Topic                 | Decision                                                                                                                                     | Status  |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| States                | `backlog`, `todo`, `in_progress`, `blocked`, `done`                                                                                          | Decided |
| Moving items          | Free movement between any states                                                                                                             | Decided |
| Columns               | Fixed, one per state                                                                                                                         | Decided |
| Archive               | Not on the main board. Lives on its own page or tab                                                                                          | Decided |
| Delete                | A real delete exists, separate from archive                                                                                                  | Decided |
| Users                 | One user for now                                                                                                                             | Decided |
| Archived is a...      | Flag (`archivedAt`), not a fifth state, so an item keeps its state while archived                                                            | Decided |
| Where delete is       | Only an archived item can be deleted, from the Archive tab, after a confirm step. `core` enforces "archive first"                            | Decided |
| Order inside a column | An integer `position`; a move names the target state and index                                                                               | Decided |
| Archived items        | Read-only: update and move throw `ConflictError`, even when nothing would change. Only restore and delete work on them                       | Decided |
| Item reference        | Integer `boardNumber` per item, shown as `PK-12`. Never reused. The REST API accepts it in place of the id                                   | Decided |
| Titles                | Not unique. The `boardNumber` is how a person points at an item                                                                              | Decided |
| Reaching the service  | Through the tRPC context (`ctx.workItems`). `apps/api/src/composition.ts` builds the real one; `buildServer` takes an optional one for tests | Decided |
| Where data lives (M2) | In the API's memory, one store per `buildServer` call. A page refresh keeps items; an API restart empties the board                          | Decided |
| Position on create    | The server puts a new item at the end of its column. The client cannot choose a position; `move` (2d) does that                              | Decided |
| Position on move      | The index in the target column after the move. Past the end is clamped to the end; the schema rejects negatives                              | Decided |
| `updatedAt` on move   | Only the moved item gets a new one. A move to the place it already holds writes nothing                                                      | Decided |
| Partial update        | Only the fields sent change (`notes: ''` clears the notes). If nothing would differ, nothing is written                                      | Decided |
| Where input is judged | At the edge, by the shared schemas. `core` trusts its typed input and does not repeat the title rules                                        | Decided |
| Where tests live      | In a `test/` folder beside `src` in each package, not next to the code. The move is slice 2d.1                                               | Decided |
| Positions on archive  | The column closes the gap: what is left is renumbered 0, 1, 2... Only the archived item gets a new `updatedAt`                               | Decided |
| Restore               | To the end of the column for the item's state, with a new `updatedAt`                                                                        | Decided |
| Repeating             | Archiving an archived item, or restoring an active one, returns it as it is and writes nothing, so the first `archivedAt` is kept            | Decided |
| Delete result         | `deleteWorkItem` returns the item it removed. Its `boardNumber` is never reused                                                              | Decided |
| Archived list order   | Most recently archived first; at the same instant, the higher `boardNumber` first                                                            | Decided |
| Drag and drop         | Slice 2f, required, with `@hello-pangea/dnd`. The arrow buttons and column select stay                                                       | Decided |
| Showing a drop        | The board shows the expected result at once, and rolls back if the move fails                                                                | Decided |
| Reorder rules         | One pure `applyMove(board, move)` in `core`, used by the web app too, so `web` depends on `core`                                             | Decided |
| Pausing drag          | No dragging while a move is being saved, or on a card that is being edited                                                                   | Decided |

## Data objects (`packages/shared`)

Every type is inferred from a zod schema, as in the rest of the project.

| Schema                | Shape                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `WorkItemIdSchema`    | A branded string, like `UserId`, so only parsed ids are accepted                                                                                                                                                                                                                                                                                                         |
| `WorkItemStateSchema` | `z.enum(['backlog', 'todo', 'in_progress', 'blocked', 'done'])`, a union of those strings                                                                                                                                                                                                                                                                                |
| `WorkItemSchema`      | `id`, `boardNumber` (branded integer, 1 or more, assigned at creation, never reused), `title` (trimmed, 1-120 chars), `notes` (up to 5000, may be empty, no default), `state`, `categoryId` (or `null`), `size` (or `null`), `assignedTo` (1-50 chars, trimmed, or `null`), `position` (integer, 0 or more), `createdAt`, `updatedAt`, `archivedAt` (ISO date or `null`) |
| `CreateWorkItemInput` | `title`, optional `notes` (default empty), optional `state` (default `backlog`), optional `categoryId` (default none), optional `size` (default none), optional `assignedTo` (default none)                                                                                                                                                                              |
| `UpdateWorkItemInput` | `id`, optional `title`, optional `notes`, optional `categoryId` (`null` takes it away), optional `size` (`null` takes it away), optional `assignedTo` (`null` takes it away)                                                                                                                                                                                             |
| `MoveWorkItemInput`   | `id`, target `state`, target `position` in that column                                                                                                                                                                                                                                                                                                                   |
| `WorkItemIdInput`     | `{ id }`, shared by archive, restore and delete                                                                                                                                                                                                                                                                                                                          |
| `BoardSchema`         | One list of items per state, each ordered by `position`                                                                                                                                                                                                                                                                                                                  |

TypeScript's `enum` keyword is not used. A zod enum gives the runtime check, the type and exhaustive
`switch` checking (with `assertNever`) from one definition.

`BoardSchema` checks shape only. It does not check that an item's `state` matches its column, or that an id
appears once. `getBoard` builds the columns from the items, so that rule belongs to `core`: the `getBoard`
tests (slice 2b) must assert that every item lands in the column for its own `state`.

## Logic (`packages/core`)

`core` stays free of HTTP and of any database. It depends on three things passed in, the same idea as the
`Clock` parameter on `greet()`:

- a `WorkItemRepository` interface (sketch below),
- a `Clock`, so timestamps are testable,
- an `IdGenerator`, so ids are testable.

They arrive together as one `deps` object. `createWorkItemService(deps)` returns the operations below, and
`type WorkItemService = ReturnType<typeof createWorkItemService>` is the service's type, so it is never written
out twice. `core` declares `IdGenerator` but cannot create ids (it has no `crypto` types); `apps/api` supplies
the real one.

```ts
interface WorkItemRepository {
  list(options: { archived: boolean }): Promise<WorkItem[]>;
  get(id: WorkItemId): Promise<WorkItem | undefined>;
  save(item: WorkItem): Promise<void>; // insert or update
  saveMany(items: WorkItem[]): Promise<void>; // renumbering after a move
  delete(id: WorkItemId): Promise<boolean>; // false if there was no such item; never throws for that
  nextBoardNumber(): Promise<WorkItemNumber>; // 1, 2, 3...; never goes back, even after a delete
}
```

The repository hands out copies, so changing an item you were given never changes what is stored. A new or
restored item goes to the end of its column: the highest active `position` there plus 1 (0 for an empty column).
Archived items don't count. Their stored `position` means nothing, and the column they left has been renumbered.

| Function          | What it does                                                              |
| ----------------- | ------------------------------------------------------------------------- |
| `getBoard`        | Active (non-archived) items grouped by state and ordered by `position`    |
| `listArchived`    | Archived items, most recently archived first                              |
| `createWorkItem`  | New item at the end of its column, with the next `boardNumber`            |
| `updateWorkItem`  | Change title or notes, set `updatedAt`                                    |
| `moveWorkItem`    | Change state and position, renumbering the affected columns               |
| `archiveWorkItem` | Set `archivedAt`; the item keeps its state, and its column closes the gap |
| `restoreWorkItem` | Clear `archivedAt`; the item returns to the end of its previous column    |
| `deleteWorkItem`  | Remove an archived item permanently, and return it                        |

The reordering is done by two pure functions in `reorder.ts`: `insertAt`, used by `moveWorkItem`, and
`removeFrom`, used by `moveWorkItem` and `archiveWorkItem`.

An `InMemoryWorkItemRepository` lives in `core` for tests and for the first working version of the app.

An unknown id throws `NotFoundError`. A request that the item's current state does not allow (updating or moving
an archived item, deleting an active one) throws `ConflictError`, which `apps/api/src/errors.ts` maps to tRPC's
`CONFLICT` (HTTP 409).

## API (`apps/api`)

A `workItem` router beside `hello`. Each procedure uses the shared schemas for `.input()` and `.output()`.

| Procedure           | Kind     | Calls             |
| ------------------- | -------- | ----------------- |
| `workItem.board`    | query    | `getBoard`        |
| `workItem.archived` | query    | `listArchived`    |
| `workItem.create`   | mutation | `createWorkItem`  |
| `workItem.update`   | mutation | `updateWorkItem`  |
| `workItem.move`     | mutation | `moveWorkItem`    |
| `workItem.archive`  | mutation | `archiveWorkItem` |
| `workItem.restore`  | mutation | `restoreWorkItem` |
| `workItem.delete`   | mutation | `deleteWorkItem`  |

## UI (`apps/web`)

- **Board page:** a column per state, one card per item showing `PK-n` and the title, with a form to add an item and controls
  to edit, move and archive.
- **Archive page:** the archived items, each with its number, title and column, and Restore and Delete. Delete
  asks for a second click to confirm.
- The two pages start as tabs held in component state. A router can come later if each page needs its own URL.
- Moving started with a simple control (buttons and a column select). Slice 2f adds drag and drop beside it.
- Changes use TanStack Query mutations, then refresh the board and the archive.

## Order of work

Thin end-to-end slices, with the real database last, so the app is usable early and the types and flow
(the learning goal) come before the plumbing.

### Milestone 2: the board, on an in-memory store

| Slice | What                                                                                                     | Done when                                                                       |
| ----- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 2a    | Schemas in `shared` with tests                                                                           | The schemas accept and reject the right data                                    |
| 2b    | Item `boardNumber` in `shared`; repository, in-memory version, `getBoard` and `createWorkItem` in `core` | Tests create items and read them back grouped by state                          |
| 2c    | `workItem.board` and `workItem.create`; a column per state and an add form in `web`                      | You can add an item in the browser and see it in a column                       |
| 2d    | `update` and `move` through all layers                                                                   | You can edit an item and move it between states and places                      |
| 2d.1  | Move the tests out of `src` into a `test/` folder in each package                                        | `src` holds only app code, and every test still runs                            |
| 2e    | `archive`, `restore`, `delete`, `archived`; the Archive tab                                              | Archiving removes it from the board; restore brings it back                     |
| 2f    | Drag and drop                                                                                            | Cards can be dragged within and between columns, and stay there after a refresh |

Data lives in memory in this milestone, so it resets when the API restarts.

#### 2d.1: tests in their own folder

Its own branch and PR, after 2d merges and before 2e starts, so the file moves don't bury other changes.
It changes no behaviour.

- Move the tests, `test-fixtures.ts` and the repository contract test with `git mv` into a `test/` folder
  beside `src`, mirroring the folders inside `src`.
- Point imports of app code at `../src/...`.
- Add `test` to `include` in each `tsconfig.json`, so typecheck and lint still cover the tests.
- Update the paths in `FILES.md` and record the layout rule in the project `CLAUDE.md`.
- Check that the same number of tests runs before and after the move.

### Milestone 3: persistence

- A SQLite implementation of `WorkItemRepository`, with migrations, behind the same interface.
- `DATABASE_URL` (already reserved in `.env.example`) selects the database. Postgres for production later.
- The repository tests run against both the in-memory and SQLite versions.
- Dependency and environment changes follow the rules in `docs/ENVIRONMENT.md`.

**Decisions (slice 3a):**

| Decision             | Choice                                                                                                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Query library        | Kysely over better-sqlite3. Drizzle was the other candidate; Kysely keeps the table type derived from the shared schema, with no second definition                       |
| Where the code lives | A new workspace package, `packages/db`. It depends on `core` (for the interface) and `shared`; `core` knows nothing about it                                             |
| Table types          | The `work_items` table is typed as `WorkItem`, inferred from the zod schema. A `CamelCasePlugin` maps `boardNumber` to `board_number`, so no row type is written by hand |
| Reading rows         | Each row is parsed with `WorkItemSchema` on the way out, so a bad row in the file fails loudly instead of reaching the screen                                            |
| Migrations           | Kysely's migrator, with the migrations in TypeScript files in `packages/db/src/migrations`                                                                               |
| Sharing the contract | `core` exports its repository contract tests as `@personalkanban/core/repository-contract`, so the SQLite repository must pass the same tests as the in-memory one       |
| Board numbers        | A one-row counter table, so a number is never reused after a delete                                                                                                      |

**Decisions (slice 3b):**

| Decision       | Choice                                                                                                   |
| -------------- | -------------------------------------------------------------------------------------------------------- |
| Setting        | `DATABASE_URL`, as `file:` followed by a path. The prefix leaves room to tell a Postgres URL apart later |
| Default        | `file:./dev.db`, so the board is kept without any setup                                                  |
| Relative paths | Taken from the repository root, where `.env` is, not from the folder the server was started in           |
| Migrating      | At startup, before the server listens                                                                    |
| Tests          | A server built without a file uses SQLite `:memory:`, so no test writes to the real database             |

**Decisions (slice 3c):**

| Decision | Choice                                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where    | In the service in `core`, because the rule being protected (one position per item in a column) is its own                                         |
| How      | A queue of promises: each write waits for the one before it. Reads do not queue                                                                   |
| What not | No database transaction around a whole operation. That needs a new repository method, and is what a second API process or Postgres would call for |

**Slices:**

| Slice | Goal                                                                                     |
| ----- | ---------------------------------------------------------------------------------------- |
| 3a    | The SQLite repository in `packages/db`, passing the contract. Not wired into the API yet |
| 3b    | `DATABASE_URL`, the composition root and the docs: the API stores items in a file        |
| 3c    | Serialize writes, so two creates at once cannot get the same position                    |

### Milestone 4: authentication

You sign in with a password, and the board is closed to anyone who has not.

**Decisions:**

| Decision         | Choice                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------ |
| Library          | None for the rules: our own passwords and server-side sessions. Better Auth would bring its own types              |
| Account          | One, with a username and password, set by a command run on the server (4b). No sign-up page                        |
| Usernames        | Trimmed and lowercased, so `Ada` and `ada` are the same                                                            |
| Password rules   | 12 to 128 characters when set. Signing in only checks it is not empty or oversized                                 |
| Hashing          | `scrypt`, built into Node, at OWASP's minimum cost. The cost is stored in each hash, so it can be raised later     |
| The command      | `pnpm set-password` asks for the password twice, hidden, so it is never in the shell's history                     |
| Sessions         | A random token the browser keeps; only a SHA-256 hash of it is stored. Lasts 30 days from signing in               |
| The cookie       | `pk_session`: `HttpOnly`, `SameSite=Strict`, and `Secure` when the request came over HTTPS                         |
| Password change  | Signs out every session                                                                                            |
| Guessing         | After 5 failures in a row, attempts are refused for 1 minute. Counted in `core`, one at a time, in memory          |
| What that allows | Someone who keeps guessing can also delay the owner's sign-in. Acceptable for one user; nothing is locked for good |
| Wrong sign-in    | The same message for an unknown name and a wrong password                                                          |
| Work items       | No owner column: one user, one board                                                                               |
| What is closed   | Every `workItem` procedure. `auth.*`, `hello.greet` and `/health` stay open                                        |
| A session ending | The next refused request takes the browser back to the sign-in page                                                |

**Slices:**

| Slice | Goal                                                                                          |
| ----- | --------------------------------------------------------------------------------------------- |
| 4a    | Sign-in, sign-out and session rules in `core`, with schemas in `shared` and in-memory storage |
| 4b    | SQLite tables and repositories, the password hasher and the account command                   |
| 4c    | `auth.login`, `auth.logout` and `auth.me`, with a cookie filling `ctx.user`. Board still open |
| 4d    | Login screen and sign-out button, then protect every `workItem` procedure                     |

### Milestone 5: a REST layer

Other programs can use the board over ordinary HTTP. The web app stays on tRPC.

**Decisions:**

| Decision    | Choice                                                                                                |
| ----------- | ----------------------------------------------------------------------------------------------------- |
| How         | Fastify routes using the zod schemas (`fastify-type-provider-zod`), a second thin adapter over `core` |
| What not    | Not generated from the tRPC procedures: that would tie REST to tRPC                                   |
| Signing in  | The same session cookie as the web app. API keys could come later                                     |
| Description | OpenAPI 3.1, built from the route schemas, with a page at `/api/docs`. Open without signing in        |
| Errors      | `{ "message": ... }`, with `issues` when the input was invalid                                        |

**Slices:**

| Slice | Goal                                                                              |
| ----- | --------------------------------------------------------------------------------- |
| 5a    | The plumbing, the description page, error replies, and `login`, `logout` and `me` |
| 5b    | The board and work-item routes, behind one sign-in check                          |
| 5c    | Items can be addressed as `PK-12` as well as by id                                |

Not part of it: deployment, which is milestone 6.

### Milestone 6: deployment at home

One command starts the whole app on a machine at home, and the board survives updates.

**Decisions:**

| Decision   | Choice                                                                                 |
| ---------- | -------------------------------------------------------------------------------------- |
| Where      | A machine at home, not on the public internet                                          |
| One server | The API serves the built web app, so there is one process, one port and no CORS        |
| How        | A Docker image, with the database on a volume                                          |
| TypeScript | Still run through `tsx`, with no compile step. `tsx` is therefore a runtime dependency |
| HTTPS      | Not built in. A private network such as Tailscale encrypts the traffic if wanted       |

**Slices:**

| Slice | Goal                                                            |
| ----- | --------------------------------------------------------------- |
| 6a    | Serve the web app, stop cleanly, and trust a proxy when told to |
| 6b    | Dockerfile and compose file; CI builds the image                |
| 6c    | A backup command and a deployment guide                         |

Left for a public server, if that ever comes: limiting guesses per address, security headers, and turning off
`/api/docs`.

### Milestone 7: categories and search

Issues 29, 30 and 31. An item can be put in a category, which shows as a coloured header, and the board can be
searched.

**Decisions:**

| Decision                  | Choice                                                                                             |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| Categories per item       | One or none, since a card has one header                                                           |
| Colours                   | A fixed set of eight names in `shared`; the web app decides their look, and a test checks contrast |
| Names                     | Trimmed, 1 to 30 characters, unique whatever the capitals                                          |
| Deleting one in use       | Its items stay, without a category, and their `updatedAt` does not move                            |
| An unknown category       | 400, not 404, so that it cannot be taken to mean that the item is missing                          |
| Writing at once           | The work item and category services share one write queue                                          |
| Foreign key               | None, as with sessions: the services keep the rule                                                 |
| What search looks at      | Title and notes, ignoring case; an item name such as `PK-12` only when it matches whole            |
| Where matching happens    | One `matchesSearch` in `core`, used by the web app on what it has loaded and by `GET /api/items`   |
| Archived items            | Left out of a search unless "include archive" is on                                                |
| Reordering while narrowed | Off: dragging and the up and down buttons. The column select still works                           |

**Slices:**

| Slice | Goal                                                  |
| ----- | ----------------------------------------------------- |
| 7a    | Create, change and delete categories (issue 29)       |
| 7b    | Give an item a category, shown as a header (issue 30) |
| 7c    | Search and filter (issue 31)                          |

### Milestone 8: bills

Issue 38. A Bills tab for keeping track of which bills have been paid, by hand, on a month calendar. Built; what
is in each layer is in [docs/BILLS.md](BILLS.md).

**Decisions:**

| Decision                 | Choice                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| What it does             | Tracks only. It never pays, holds no payment links and no bank or card numbers, and has no autopay flag            |
| Marking paid             | By hand, and it can be undone. Nothing is ever marked paid for you                                                 |
| How often a bill repeats | Once, weekly, monthly, quarterly or yearly                                                                         |
| When a bill is due       | A date (such as the 15th), a week of the month (1st, 2nd, 3rd, 4th or last), or for weekly bills a day of the week |
| A week of the month      | A calendar row, Sunday to Saturday. The partial first row is the 1st week; `last` is the row with the last day     |
| A date the month lacks   | The 31st falls on the last day of a shorter month                                                                  |
| Late                     | From the day after the due date, or after the Saturday of a week bill                                              |
| Amounts                  | Optional, in whole cents, on the bill and again on each payment                                                    |
| Each period              | Paid on its own: December can be paid while November is not                                                        |
| The count on the tab     | Unpaid bills of the current month, late ones included. Earlier months are listed above the calendar, not counted   |
| Bills and the board      | Separate. Bills are not cards                                                                                      |
| Today                    | Comes from the browser and is passed in, so `core` never reads the clock for a date and tests set their own        |
| Deleting a bill          | Asks first, then removes it with its payments                                                                      |
| Ending a bill            | An optional last month it applies, not a pause switch                                                              |
| The tab at zero          | Plain `Bills`, with no `(0)`                                                                                       |

**Slices:**

| Slice | Goal                                                                                |
| ----- | ----------------------------------------------------------------------------------- |
| 8a    | The due-date rules: pure functions in `core`, with tests                            |
| 8b    | Schemas in `shared`, the service and repository in `core`, the SQLite tables        |
| 8c    | tRPC and REST                                                                       |
| 8d    | The Bills tab: calendar, forms, marking paid, the earlier-months list and the count |

## Open questions

- **Position strategy.** Integer positions mean a move renumbers the items in the affected columns. That is
  simple and fine for one user, and drag and drop (2f) keeps it. Fractional ordering would avoid renumbering.
- **Item names in tRPC.** The REST API accepts `PK-12`; the tRPC inputs still take ids, which is all the web
  app needs.
- **Numbers per board.** One board means one counter. With more boards or users it becomes per board.
