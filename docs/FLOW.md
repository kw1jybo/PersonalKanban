# How a request flows through the code

This follows one click of the **Greet** button from the browser to the server and back, and shows which file
does what at each step. For a per-file reference see `docs/FILES.md`.

> **Note:** slice 2c replaced the greeting screen with the board, so `App.tsx` no longer has the Greet form.
> The `hello.greet` procedure and its tests are still there, and this walkthrough (and the "greeting example"
> sections below) describe how it was wired. The current screen, and the idea of a service reaching a handler
> through the context, are covered in "A second request: adding an item" near the end.

## The four pieces

| Folder            | Job                                                            | C# equivalent             |
| ----------------- | -------------------------------------------------------------- | ------------------------- |
| `packages/shared` | The **shape** of the data and its validation rules. No logic.  | A Contracts / DTO project |
| `packages/core`   | The **logic**. Plain functions; knows nothing about HTTP.      | Domain / service layer    |
| `apps/api`        | Receives HTTP requests, validates them, calls `core`, replies. | Controller / minimal API  |
| `apps/web`        | The React page in the browser.                                 | The frontend              |

Dependencies point one way: `web` and `api` use `shared`; `api` uses `core`; `core` uses `shared`. `shared`
uses nothing in the repo. `web` never imports server code. It imports only the _type_ of the API's router.
Since slice 2f `web` also uses `core`, for one pure function (`applyMove`); see "A fifth request" below.
`api` also uses `packages/db`, which stores the work items in SQLite; see "Behind the repository".

Two files are both called `hello.ts`, and they do different jobs:

- `packages/shared/src/schemas/hello.ts` is the **shape**: "a greet request has a `name`".
- `packages/core/src/hello.ts` is the **logic**: "given a name, build the message".

## The request, step by step

```
 BROWSER                                              SERVER
 -------                                              ------
 apps/web/src/App.tsx
   user types "Ada", clicks Greet
   GreetInputSchema.safeParse(...)   <-- same schema as the server uses (packages/shared)
        |
 apps/web/src/trpc.ts + main.tsx
   tRPC client sends   GET /trpc/hello.greet?input={"name":"Ada"}
        |
 Vite dev server (apps/web/vite.config.ts)
   proxies /trpc  -->  http://127.0.0.1:3000
        |
        v
                                         apps/api/src/server.ts
                                           Fastify receives the request, hands /trpc to tRPC
                                                |
                                         apps/api/src/router.ts   (procedure hello.greet)
                                           1. .input(GreetInputSchema)    <-- packages/shared
                                              validates the request; applies defaults
                                           2. calls greet(ctx.user?.id, input) -> packages/core
                                                |                              (apps/api/src/context.ts supplies ctx)
                                           3. .output(GreetOutputSchema)  <-- packages/shared
                                              checks the reply has the promised shape
        <-------------------------------------+
 App.tsx
   useQuery returns the data; the page shows  "Hello, Ada!"
```

A concrete example of the data at each stage:

| Stage                               | Value                                                                     |
| ----------------------------------- | ------------------------------------------------------------------------- |
| Browser sends                       | `{ name: "Ada" }`                                                         |
| After `GreetInputSchema` parses it  | `{ name: "Ada" }` (trimmed, 1-50 characters, otherwise rejected)          |
| `greet()` returns                   | `{ message: "Hello, Ada!", greetedAt: "2026-...", authenticated: false }` |
| After `GreetOutputSchema` checks it | Same value, confirmed to match the shape                                  |
| Browser receives                    | The same object, with its type known automatically                        |

`packages/shared` is consulted at both doors, going in and going out. It never does any work itself.

### Who is "authenticated"?

`apps/api/src/fastify-context.ts` builds the per-request context. It reads the session cookie, asks
`auth.authenticate` who it belongs to, and puts the answer in `ctx.user`. So `authenticated` is `true` for a
signed-in browser. See "Signing in".

## Two kinds of safety: compile time and run time

The same schema protects you twice, in different ways.

|                | When                    | What it checks                                | Tool                     |
| -------------- | ----------------------- | --------------------------------------------- | ------------------------ |
| **Types**      | While you write / build | Your code uses the data correctly             | `tsc` (`pnpm typecheck`) |
| **Validation** | While the app runs      | Data that arrives over the network is genuine | zod, in `router.ts`      |

Types disappear when the code runs, so they cannot stop a bad request from the network. zod can, and
`z.infer` turns the same schema back into a TypeScript type, so there is one definition for both.

The browser gets its types from `import type { AppRouter }` in `apps/web/src/trpc.ts`. Change a procedure's
input or output on the server and the web code stops compiling until it is updated. No type is written twice.

## Errors

1. `core` throws a `DomainError` subclass (for example `NotFoundError`). It has no idea what HTTP is.
2. The middleware in `apps/api/src/trpc.ts` catches it and asks `toTRPCCode` in `apps/api/src/errors.ts` for
   the matching transport code (`NOT_FOUND`, `FORBIDDEN`, `BAD_REQUEST`, `CONFLICT`, `UNAUTHORIZED`,
   `TOO_MANY_REQUESTS`).
3. That function ends in `assertNever`. Add a new error class and the code will not compile until you map it.
4. The browser receives a normal tRPC error, and `useQuery` exposes it as `greeting.error`.

## Adding a field: the order to work in

Using "add an optional `greeting` to the hello feature" as the example. Work from the contract outward and let
the compiler tell you what else needs to change.

1. **`packages/shared`**: add the field to the schema, for example
   `greeting: z.string().trim().min(1).max(20).default('Hello')`.
2. Run `pnpm typecheck`. It fails wherever code builds the type by hand without the new field. In this project
   that is the tests in `packages/core`.
3. **`packages/core`**: use the field in the logic, and update the tests to pass a complete input.
4. **`apps/web`**: add a form control for it. The type of the request already includes the new field.
5. Run `pnpm typecheck`, `pnpm lint` and `pnpm test`.

### Why the default is not applied inside `core`

zod has two types for a schema with a default:

| Type                                     | Written as                         | `greeting` is |
| ---------------------------------------- | ---------------------------------- | ------------- |
| What a caller may send (**input**)       | `z.input<typeof GreetInputSchema>` | optional      |
| What you have after parsing (**output**) | `z.infer<typeof GreetInputSchema>` | required      |

`GreetInput` is the output type, so `core` always receives complete, validated data. The edge (tRPC plus zod)
applies the default once. If `core` accepted the input type it would have to apply the default itself,
duplicating the schema.

## Following a change through the code (the greeting example)

How you find every place a change touches, and why the web app needed only one edit. For any new piece of data,
ask two questions: **where is it defined**, and **who uses it?** Then walk the chain in order.

| Step | Question                | Answer            | File                           |
| ---- | ----------------------- | ----------------- | ------------------------------ |
| 1    | Where is the contract?  | The request shape | `packages/shared/.../hello.ts` |
| 2    | Who builds the message? | `greet()`         | `packages/core/src/hello.ts`   |
| 3    | Who builds the request? | The form          | `apps/web/src/App.tsx`         |

Steps 2 and 3 come from reading the code. The tools find everything else, and each one catches a different kind
of miss:

| Tool                | What it caught for the `greeting` field                                                               |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`    | Two tests in `packages/core` built a `GreetInput` by hand without `greeting` (types, build time)      |
| `pnpm test`         | Three stale expectations: the schema test, the `greet()` message and the HTTP test (values, run time) |
| "never read" errors | Two leftover variables in `App.tsx` that nothing used (`noUnusedLocals` in the strict tsconfig)       |

Types cannot see a wrong value, only a wrong shape, so run both commands after every change.

### Why the web app needed only one edit

`apps/web` never writes down what a greet request looks like. The type is derived from the server:

```
packages/shared/.../hello.ts    GreetInputSchema            the field list
        |
apps/api/src/router.ts          .input(GreetInputSchema)    the procedure is defined with that schema
        |
apps/api/src/index.ts           export type AppRouter       the router's type carries the input shape
        |
apps/web/src/trpc.ts            createTRPCContext<AppRouter>()   the browser imports only that type
        |
apps/web/src/App.tsx            trpc.hello.greet.queryOptions({ name, greeting })
                                                            its parameter type IS the input shape
```

Adding `greeting` to the schema made `queryOptions` accept a `greeting` property with no edit to the web app's
types. Try a wrong key such as `greetingg` and the editor flags it. In a project with a hand-written client you
would update the request type, the response type and every call site. Here those types do not exist. The only
web code that changed was the code that _uses_ the data: the state, the form and the input box. The web app also
imports `GreetInputSchema` from `shared` for its own validation, so the browser-side rules are the same object
as the server's, not a copy.

### Optional fields change nothing downstream

The web edit was optional. With `.default(...)` on the field, the page kept working before any web change: the
API filled in the default for a missing `greeting`. Had the field been required, the compiler would have broken
`App.tsx` until it was fixed, the same way it broke the tests. So changing the contract shows what else must
change, and making a new field optional means nothing else has to change at all.

### Two form patterns the example uses

- **Typed value vs submitted value.** `draft` and `greetingDraft` hold what is in the boxes. `name` and
  `greetingText` hold what was last submitted, and only those feed the query, so a request goes out on Greet and
  not on every keystroke.
- **Empty box means "not provided".** `greetingDraft || undefined` stops an empty box from being sent as `''`,
  which would fail `min(1)` and silently do nothing. The schema then applies its default, so the browser never
  repeats it.

### Mistakes this example surfaced

| Mistake                                  | Symptom                                       | Cause                                                                    |
| ---------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------ |
| Message code placed in the schema file   | Red squiggles on `input` in `packages/shared` | The schema describes a shape; `greet()` in `core` builds the text        |
| `` `${input.greeting, input.name}!` ``   | Message was `Ada!` instead of `Hello, Ada!`   | A comma inside one `${ }` keeps only the last value; use one `${ }` each |
| Existing tests expecting only `{ name }` | Failures in `shared` and `api` tests          | The default now appears in parsed data; update the expected values       |

## A second request: adding an item (`workItem.create`)

Same road as the greeting, with two new ideas: a **mutation** (it changes data) and a **service** that the
handler reaches through the context.

```
 BROWSER
 apps/web/src/AddItemForm.tsx
   user types "Write docs", picks "To do", presses Add
   parseAddItemForm({ title, state })       --> apps/web/src/parse-add-item-form.ts
     CreateWorkItemInputSchema.safeParse        <-- packages/shared (the schema the server uses)
        |
   useMutation(trpc.workItem.create) sends
   POST /trpc/workItem.create   body {"title":"Write docs","notes":"","state":"todo"}
        |
 Vite proxy  /trpc  -->  http://127.0.0.1:3000
        v
                                    apps/api/src/server.ts  -->  router.ts  -->  work-item-router.ts
                                      1. .input(CreateWorkItemInputSchema)   <-- packages/shared
                                         validates; trims the title; fills in the defaults
                                      2. ctx.workItems.createWorkItem(input)  --> packages/core
                                           work-item-service.ts picks the position (end of the column),
                                           the next board number, an id and the timestamps, then saves
                                           through the repository
                                      3. .output(WorkItemSchema)             <-- packages/shared
        <-----------------------------------+
 AddItemForm.tsx   onSuccess: clear the title, then invalidateQueries(workItem)
 Board.tsx         refetches workItem.board, and the new card appears in its column
```

### Query or mutation

| Procedure         | Kind     | HTTP                                  | In the web app                     |
| ----------------- | -------- | ------------------------------------- | ---------------------------------- |
| `workItem.board`  | query    | `GET /trpc/workItem.board`            | `useQuery` in `Board.tsx`          |
| `workItem.create` | mutation | `POST /trpc/workItem.create` + a body | `useMutation` in `AddItemForm.tsx` |

A query reads and may be repeated freely. A mutation changes data, so it is sent as a `POST` with the input as
the JSON body. The browser refreshes the board by marking every cached `workItem` result (the board and
the archive) stale (`invalidateQueries`), which makes `useQuery` fetch what is on screen again.

### How the service reaches the handler

The handler is one line, `ctx.workItems.createWorkItem(input)`. The service comes from the **context**, the same
per-request object that carries the signed-in `user`:

1. `apps/api/src/composition.ts` builds the one real service: the SQLite repository, the real clock and a
   `randomUUID` id generator. It is the only place that knows the real implementations, like the service
   registrations in `Program.cs`.
2. `buildServer` in `server.ts` calls it once, at startup (or takes a service from the test that is building the
   server) and gives the services to `makeCreateContext` in `fastify-context.ts`.
3. `makeCreateContext(services)` returns the function Fastify calls for each request. That inner function builds
   `{ user, sessionCookie, auth, workItems }`, so every request sees the same services.

A module-level singleton would be simpler to write, but every test would share one store and nothing could swap
it. With this shape each `buildServer` call without a database file gets a fresh, empty store, which is why every
API test starts with an empty board.

### Where the data lives

In a SQLite file, `dev.db` at the repository root unless `DATABASE_URL` names another. A page refresh and an API
restart both keep the items. To start over, stop the API and delete the file.

### Why the form is checked twice

`parseAddItemForm` runs the shared schema in the browser so the user gets a friendly message at once ("Enter a
title"). The server runs the same schema again, because anything arriving over the network can be wrong or
hostile. It is one schema, so the two checks cannot drift apart.

## A third request: moving an item (`workItem.move`)

The road is the same again. What is new is that one request changes several stored items.

```
 BROWSER
 apps/web/src/WorkItemCard.tsx
   user presses the down arrow on PK-1, the first card in Backlog
   onMove({ id, state: 'backlog', position: 1 })   (the mutation from use-move-work-item.ts)
        |
   POST /trpc/workItem.move   body {"id":"...","state":"backlog","position":1}
        v
                                    apps/api/src/work-item-router.ts
                                      1. .input(MoveWorkItemInputSchema)     <-- packages/shared
                                         rejects a negative or fractional position
                                      2. ctx.workItems.moveWorkItem(input)   --> packages/core
                                           work-item-service.ts  loads the item and the board
                                           reorder.ts            applyMove returns the board as it will
                                                                 look: the item placed, the column it left
                                                                 closed up, positions renumbered
                                           work-item-service.ts  stamps the moved item and saves the
                                                                 changed columns with saveMany
                                      3. .output(WorkItemSchema)             <-- packages/shared
        <-----------------------------------+
 use-move-work-item.ts  onSettled: refreshWorkItems() --> apps/web/src/use-refresh-work-items.ts
 Board.tsx              refetches workItem.board, and the cards appear in their new order
```

### What `position` means

It is the index the item should have in the target column **after** the move, counting from 0. The card sends
`index - 1` for up and `index + 1` for down. The column select sends `Number.MAX_SAFE_INTEGER`, and since a
position past the end is clamped to the end, that means "put it last".

### Worked examples

| Move                                 | Before                            | After                         |
| ------------------------------------ | --------------------------------- | ----------------------------- |
| `A` to position 2, same column       | `[A0, B1, C2, D3]`                | `[B0, C1, A2, D3]`            |
| `B` to position 1 of another column  | from `[A0, B1, C2]` to `[X0, Y1]` | `[A0, C1]` and `[X0, B1, Y2]` |
| `B` to position 99 of another column | into `[X0, Y1]`                   | `[X0, Y1, B2]`                |

- Only the moved item gets a new `updatedAt`. Neighbors whose positions shift were not edited.
- Moving an item to the place it already holds writes nothing.
- `boardNumber` never changes.
- An unknown id throws `NotFoundError` in `core`, which reaches the browser as a 404.

### Why the reorder is its own function

`applyMove` in `packages/core/src/reorder.ts` takes a board and returns a new board (it is built on `insertAt`
and `removeFrom`, which work on one column). It has no repository and no clock, so its tests need no setup and no
`await`. `moveWorkItem` decides what to load, what to save and when the time is stamped.

It is a separate function for a second reason: the web app calls it too. See the next section.

### Editing an item (`workItem.update`)

`EditItemForm.tsx` checks the two boxes with `parseEditItemForm` and sends `{ id, title, notes }`.
`updateWorkItem` changes only the fields it receives, so `notes: ''` clears the notes while a missing `notes`
leaves them. If nothing would change, it writes nothing and `updatedAt` stays. That covers a request with neither
field, and also the form, which always sends both: pressing Save without typing anything is not an edit.

The title rules (trimmed, not blank, at most 120 characters) are applied by the schema in the browser and again
at the API. `core` trusts what it is given and does not check them a second time.

## A fourth request: a refused delete (`CONFLICT`)

A request can be well formed and name a real item, and still not be allowed because of the item's current state.
The screen offers Delete only on archived items, so this takes an out-of-date screen. For example, two windows
show the Archive tab, PK-1 is restored in one, and Delete is then confirmed in the other before it has fetched
the list again.

```
 BROWSER
 apps/web/src/ArchivedItemRow.tsx
   user presses "Yes, delete" on a row that is out of date
   deleteItem.mutate({ id })
        |
   POST /trpc/workItem.delete   body {"id":"..."}
        v
                                    apps/api/src/work-item-router.ts
                                      1. .input(WorkItemIdInputSchema)       <-- packages/shared
                                         passes: the request is well formed
                                      2. ctx.workItems.deleteWorkItem(input) --> packages/core
                                           work-item-service.ts  the item is not archived, so it
                                                                 throws ConflictError (errors.ts)
                                                                 and deletes nothing
                                    apps/api/src/trpc.ts
                                      3. mapDomainErrors catches the error and asks
                                         toTRPCCode                           --> apps/api/src/errors.ts
                                         CONFLICT, sent as HTTP 409
        <-----------------------------------+
 ArchivedItemRow.tsx   deleteItem.isError: shows "Error: Work item <id> is not archived"
```

`onSuccess` does not run, so nothing is refreshed and the row stays out of date. It catches up when the list is
next fetched: after another successful change, when the Archive tab is opened again, or when the browser tab
becomes visible again. The message names the item's internal id, not its `PK-n` number.

| Request                    | Refused when         | Message                          |
| -------------------------- | -------------------- | -------------------------------- |
| `workItem.update`, `.move` | the item is archived | `Work item <id> is archived`     |
| `workItem.delete`          | the item is active   | `Work item <id> is not archived` |

Archiving an archived item, or restoring an active one, is not refused. It returns the item as it is, so a double
click is harmless.

The rule lives in `core`, so it holds for any caller, not only this screen. `core` knows nothing about 409: in
ASP.NET terms, `mapDomainErrors` is the exception filter that turns a domain exception into a status code.

## A fifth request: dragging a card

Dragging uses the same `workItem.move` request. Nothing changed in the API or in `shared`. What is new is that
the screen shows the result **before** the server answers, and that it does so with the server's own rules.

```
 BROWSER
 apps/web/src/Board.tsx
   user drops a card; @hello-pangea/dnd calls onDragEnd with where it came from and where it landed
   dropToMove(drop)  --> apps/web/src/drop-to-move.ts
     undefined if dropped outside every column, or back where it started: nothing is sent
     otherwise MoveWorkItemInputSchema.parse({ id, state, position })   <-- packages/shared
        |
 apps/web/src/use-move-work-item.ts
   onMutate  (before anything is sent)
     cancel any board fetch already on its way
     keep the board on screen, then replace it with applyMove(board, move)   --> packages/core
        |                         the card is now where it was dropped
   POST /trpc/workItem.move   (as in the third request)
        v
   the server does its own applyMove on the stored board, saves, answers
        |
   onError   put the kept board back; Board.tsx shows "Error: ..." above the columns
   onSettled refresh the board from the server, success or not
```

### Why the drop and the server agree

`position` is the index the card should have in its column **after** the move. That is exactly what the library
reports as `destination.index`, so `dropToMove` passes it through unchanged. Both sides then run the same
`applyMove`, so what the screen shows is what the refresh brings back. If they ever disagreed, the card would
jump when the refresh arrived.

### Droppable and draggable ids

The library knows columns and cards only by string ids, so we use ours: a column's `droppableId` is its state
(`'todo'`) and a card's `draggableId` is its item id. `dropToMove` hands both to the shared schema, which is how
a string from the library becomes a known state and a branded id again.

### Pausing

A card cannot be picked up while a move is saving, an archive is saving, or the card is being edited
(`isDragDisabled` in `WorkItemCard.tsx`). The move mutation stays pending until the refreshed board has
arrived, so "saving" covers the refresh too. The arrow buttons and the column select go through the same
mutation, so they also show their result at once, and they are disabled during a save as before.

A card is dragged by its handle, not the whole card, so its buttons and select keep working. Keyboard: Tab to
the handle, Space to lift, arrow keys to move, Space to drop, Escape to cancel.

### No flicker on drop

When a drop ends, the drag library takes the card out of its dragging state at once, which puts it back in its
old column until the board changes. TanStack Query tells React about a cache change with `setTimeout(0)` by
default, so the new board arrived one task later and a frame could paint in between: the card showed in its old
column for a moment. `main.tsx` calls `notifyManager.setScheduler(queueMicrotask)`, so the change reaches React
in the same task, before the browser paints.

### A type detail

tRPC types the arguments of `mutate` as the schema's **input**, where the id is a plain `string`.
`applyMove` wants the parsed type, with the branded `WorkItemId`. `onMutate` parses the variables with
`MoveWorkItemInputSchema` first, the same input-versus-output split as `GreetInput` earlier in this file.

## Two writes at once

Every write in the service reads the stored items, decides, then saves. Two requests can be inside it together
(two browser windows, or two calls that tRPC sends as one batch), and each `await` lets the other one run. So
both can decide from the same old data:

```
 without the queue                          with it

 create A  list: To Do is empty             create A  list, number, save      position 0
 create B  list: To Do is empty             create B  waits for A
 create A  save at position 0                         list, number, save      position 1
 create B  save at position 0
```

There is one queue (`packages/core/src/task-queue.ts`), shared by the work item and category services, and every
write takes its turn in it:

```
 work-item-router.ts   ctx.workItems.createWorkItem(input)
 work-item-service.ts  oneAtATime(createWorkItem)    joins the queue
 task-queue.ts         waits for the write before it, then runs this one
```

- Nothing outside the service changed. The router calls the same functions and gets the same results.
- A write that is refused (a 404 or 409) fails only for its own caller. The next one still runs.
- Reads do not wait. Each is one query, and `saveMany` stores all its items or none, so a read never sees half a
  move.
- The queue is in memory, so it protects one API process. A second process on the same database would need the
  database to do this, with a transaction around the whole operation.

## Behind the repository: SQLite (`packages/db`)

Every work item request ends here. Switching from the in-memory repository to this one changed only the wiring:
nothing in `core` or the router had to know.

At startup:

```
 apps/api/src/main.ts          databaseFile(env.DATABASE_URL)     env.ts: "file:./dev.db" --> full path
                               buildServer({ databaseFile })
 apps/api/src/server.ts        createAppServices(file)            once, before listening
                               app.addHook('onClose', close)      closes the database with the app
 apps/api/src/composition.ts   open, migrate, build the repositories and the services
```

A relative path is taken from the repository root, because `pnpm dev` runs the API from inside `apps/api`.

Inside `packages/db`:

```
 openDatabase(filename)             database.ts   Kysely over better-sqlite3
 migrateToLatest(db)                migrate.ts    runs the migrations this database has not had
 new SqliteWorkItemRepository(db)                 same WorkItemRepository interface as the in-memory one

 save(item)         insert, or update the row with the same id        boardNumber  --> board_number
 get(id), list()    select, then WorkItemSchema.parse on each row     board_number --> boardNumber
 saveMany(items)    one transaction: all of them or none
 nextBoardNumber()  add 1 to board_counter and return it, in one statement
```

### Where the row type comes from

`Database` in `database.ts` says the `workItems` table holds `WorkItem`, the type inferred from the zod schema.
So there is no row class and no mapping code, and a query naming a column that is not a `WorkItem` field does
not compile. The `CamelCasePlugin` converts the names in both directions.

That type is a claim the compiler cannot check: it never sees the file. So every row read is parsed with
`WorkItemSchema`, and a damaged row throws at the repository instead of reaching the screen.

### Migrations are history

A migration describes what was done to databases that already exist, so it is not edited after it has run.
`001-create-tables.ts` therefore has its own copy of the list of states, as a `CHECK` constraint, instead of
importing `WorkItemStateSchema`. Adding a state means writing a new migration (in SQLite, changing a `CHECK`
means rebuilding the table), and `migrations.test.ts` fails until there is one.

### One contract, two implementations

`describeWorkItemRepository` takes a function that makes an empty repository, so the in-memory and SQLite
versions run the same tests. SQLite is the stricter of the two: it refuses a duplicate board number, which the
`Map` never checked, so the contract tests give their items different numbers.

The user and session repositories have contracts of their own, run the same way.

## Signing in

The rules live in `core`. SQLite and the real hasher store them, and the API reaches them through `auth.login`,
`auth.logout` and `auth.me`.

```
 createAuthService(deps)

 setPassword(username, password)   hash the password, save the one account, delete every session
 login(username, password)         paused?  --> TooManyAttemptsError
                                   wrong?   --> count it, UnauthorizedError
                                   right    --> make a token; save { hash of token, userId, expiresAt }
                                                password changed meanwhile? delete it, UnauthorizedError
                                                reply { token, expiresAt, user without the hash }
 authenticate(token)               hash it, find the session, check the date --> user, or undefined
 logout(token)                     delete the session stored under its hash
```

### Four values that must not be mixed up

| Value        | Where it lives                               |
| ------------ | -------------------------------------------- |
| password     | Sent when signing in; never stored           |
| PasswordHash | Stored with the account                      |
| SessionToken | Given to whoever signs in; never stored      |
| TokenHash    | Stored with the session, and used to find it |

The last three are branded types, so storing one where another belongs does not compile. Because only the hash of
a token is stored, someone who reads the database cannot sign in with what they find.

### What `core` is handed

`core` has no `crypto`, so `AuthDeps` supplies the password hasher, the token maker and the token hash, along with
the clock and the two repositories. The tests of `core` pass simple fakes. `composition.ts` passes the real ones:

| Needed              | Real one                          | What it does                                        |
| ------------------- | --------------------------------- | --------------------------------------------------- |
| `passwordHasher`    | `apps/api/src/password-hasher.ts` | `scrypt`, salted, stored as `scrypt$N$r$p$salt$key` |
| `newSessionToken`   | `apps/api/src/session-tokens.ts`  | 32 random bytes                                     |
| `hashToken`         | `apps/api/src/session-tokens.ts`  | SHA-256                                             |
| `users`, `sessions` | `packages/db`                     | The `users` and `sessions` tables                   |

The two hashes differ on purpose. A person chooses a password, so it can be guessed: its hash is salted and slow,
which makes guessing from a stolen database slow too. A token is 256 random bits, so there is nothing to guess,
and it must give the same hash every time for its session to be found.

### Creating the account

```
 pnpm set-password
 set-password.ts           createAppServices(databaseFile(env.DATABASE_URL))
 set-password-command.ts   asks, through prompter.ts: username, then the password twice (hidden)
                           the two match?  SetPasswordInputSchema accepts them?
 auth-service.ts           setPassword: hash, save the account, sign out every session
```

The password is asked for, not typed on the command line, where the shell would keep it in its history. The
command can run while the API is running: they share the database file.

That makes the command a second process, which the sign-in queue cannot hold back. A password could be changed,
and every session deleted, while the API is still checking the old one, and the session saved afterwards would
survive. So `login` reads the account again after saving the session, and takes the session back if the password
hash is no longer the one it checked.

### Guessing

- After 5 failures in a row, every attempt is refused for a minute, without the password being checked.
- Each failure after that starts another minute. A success sets the count back to zero.
- One tRPC batch can carry many attempts, so sign-ins take turns in the same kind of queue as the writes. Each
  failure is counted before the next password is looked at.
- The count is in memory, so restarting the API clears it. Someone who keeps guessing can delay your own sign-in.
- An unknown username gets the same error as a wrong password, and still costs a hash, so neither the reply nor
  its speed tells which names exist.

### A sign-in, from the request to the cookie

```
 POST /trpc/auth.login   { username, password }
 server.ts               @fastify/cookie reads the cookies; tRPC takes the request
 fastify-context.ts      a pk_session cookie? --> auth.authenticate --> ctx.user
 auth-router.ts          LoginInputSchema checks the input, then ctx.auth.login(input)
 auth-service.ts         paused? right password? --> a new session
 auth-router.ts          ctx.sessionCookie.set(token, expiresAt)
                         replies with the user, never the token
```

After that the browser sends the cookie with every request by itself. `auth.me` replies with the user, or `null`,
and `auth.logout` deletes the session and tells the browser to drop the cookie.

| Cookie setting    | What it does                                                           |
| ----------------- | ---------------------------------------------------------------------- |
| `HttpOnly`        | Page scripts cannot read it, so an injected script cannot steal it     |
| `SameSite=Strict` | Requests started by another site do not carry it (no forged requests)  |
| `Secure`          | Set when the request came over HTTPS; plain HTTP works on your machine |
| `Expires`         | The same moment as the session in the database                         |

The router never sees Fastify. The context hands it a `SessionCookie` with `token`, `set` and `clear`, so only
`fastify-context.ts` knows how HTTP carries it.

Behind a proxy that handles HTTPS, Fastify sees plain HTTP and would leave `Secure` off. Setting up a deployment
is what `TRUST_PROXY` is for; see "One server in a deployment".

### The board is closed

Every procedure in `work-item-router.ts` is built on `protectedProcedure` (`trpc.ts`) instead of
`publicProcedure`:

```
 fastify-context.ts   no cookie, or a session that is gone or expired  --> ctx.user is undefined
 trpc.ts              protectedProcedure: ctx.user undefined?         --> UnauthorizedError, HTTP 401
 work-item-router.ts  only now is the input validated and the service called
```

The check comes before the input is validated, so a stranger learns nothing about what the input should look
like. After it, TypeScript knows `ctx.user` is not `undefined` in the handler.

`auth.*`, `hello.greet` and `/health` stay open. `work-item-router.signed-out.test.ts` takes its list of
procedures from the router itself, so a new one that is left open fails the test.

### In the browser

```
 App.tsx           asks auth.me
                     no answer yet  --> "Loading…"
                     null           --> LoginPage.tsx
                     a user         --> SignedInApp.tsx: the tabs, the board and Sign out
 LoginPage.tsx     parseLoginForm, then auth.login
                     success        --> drop cached work items, put the user in the auth.me cache
 SignedInApp.tsx   auth.logout      --> put null in the auth.me cache
```

Writing into the `auth.me` cache is what changes the screen: `App.tsx` is reading it. There is no router and no
redirect.

A session can also end while the board is open (it expires, or `pnpm set-password` is run). `query-client.ts`
watches every query and mutation: on a 401 it marks `auth.me` stale, the answer comes back `null`, and the
sign-in page appears. A refused query is not retried.

Hiding the board is only a convenience. The protection is the 401: the API refuses whatever the page shows.

## The REST way in

`/trpc` is for the web app, which shares its types. `/api` is for everything else: scripts, other languages,
`curl`. Both end in the same services, so the sign-in pause and the write queue cover both together.

```
 POST /api/auth/login   { "username": ..., "password": ... }
 server.ts         the cookie plugin reads cookies; the REST plugin is mounted at /api
 rest-api.ts       zod validation, error replies and the API description, for these routes only
 auth-routes.ts    body checked against LoginInputSchema, then auth.login (core)
                   sets the same cookie as tRPC does; replies 200 with the user
```

A route says what it takes and what it answers, and everything else follows from that:

```ts
app.post('/auth/login', {
  schema: { body: LoginInputSchema, response: { 200: PublicUserSchema, 401: ApiErrorSchema } },
}, async (request, reply) => { ... request.body is typed ... });
```

The one `schema` object validates the request, shapes the reply (properties it does not list are left out),
gives `request.body` its type and writes that route's part of the description.

| What is thrown                         | Reply                                              | Where                                  |
| -------------------------------------- | -------------------------------------------------- | -------------------------------------- |
| A domain error from `core`             | 404, 403, 400, 409, 401 or 429                     | `toHttpStatus` in `errors.ts`          |
| Input that fails its schema            | 400, with `issues`                                 | `rest-errors.ts`                       |
| Broken JSON or an unknown content type | 400 or 415                                         | Fastify, passed on by `rest-errors.ts` |
| Anything else                          | 500, `Something went wrong`; details go to the log | `rest-errors.ts`                       |

`toHttpStatus` ends in `assertNever`, like `toTRPCCode`, so a new domain error must be given a status in both.

### The board over REST

| Request                                    | Does                          | Success      |
| ------------------------------------------ | ----------------------------- | ------------ |
| `GET /api/board`                           | The items by column           | 200          |
| `GET /api/archive`                         | The archived items            | 200          |
| `GET /api/items`                           | Search                        | 200          |
| `POST /api/items`                          | Create                        | 201          |
| `PATCH /api/items/{id}`                    | Change title, notes, category | 200          |
| `POST /api/items/{id}/move`                | Move to a column and position | 200          |
| `POST /api/items/{id}/archive`, `/restore` | Take off the board, put back  | 200          |
| `DELETE /api/items/{id}`                   | Remove an archived item       | 204, no body |

Each handler is one call into `core`, the same call the tRPC procedure makes. The id comes from the address, so
the body schemas are the shared inputs with `id` left out (`MoveWorkItemInputSchema.omit({ id: true })`).

The sign-in check is one `onRequest` hook in `work-item-routes.ts`. A hook added inside a plugin covers the
routes of that plugin only, so a route added there is closed without further work, and `auth/login` outside it
stays open. `rest-signed-out.test.ts` reads the routes from the API's own description and fails until a new one
is listed with its answer.

From a terminal, `curl` keeps the cookie in a file:

```sh
curl -c cookies.txt -H 'Content-Type: application/json' \
     -d '{"username":"you","password":"..."}' http://127.0.0.1:3000/api/auth/login
curl -b cookies.txt http://127.0.0.1:3000/api/board
```

### `PK-12` in place of an id

Every `/api/items/{id}` route takes the item's name as well as its id.

```
 POST /api/items/pk-12/archive
 work-item-routes.ts    params checked against WorkItemReferenceSchema (shared)
                          "pk-12"      --> { boardNumber: 12 }
                          anything else --> { id: "..." }
 work-item-service.ts   resolveId: a number is looked up (404 "Work item PK-12 not found"); an id passes
 work-item-routes.ts    archiveWorkItem({ id })
```

The schema does the parsing, so the handler receives one of two shapes and `'id' in reference` tells TypeScript
which. Looking up and then acting are two steps, which is safe here because a board number never changes and is
never reused. The new `getByNumber` is part of the repository interface, so the same contract tests run against
the in-memory and SQLite versions.

## Categories

A category is a name and one of eight colours (`shared/src/schemas/category.ts`). The colour is only a word there;
`web/src/category-styles.ts` gives each one its look, as a `Record` over every colour. An item holds a
`categoryId` or `null`, so renaming a category changes every card at once.

```
 Categories tab    trpc.category.delete({ id })
 category-router   ctx.categories.deleteCategory(input)
 category-service  waits its turn in the shared queue
                   takes the category off every item that has it, archived ones too
                   then deletes it
 CategoryRow.tsx   refetches the categories and the work items
```

Sharing the queue matters here. Creating an item checks that its category exists and then saves, and a delete
landing between those two steps would leave an item pointing at nothing.

In an update, `categoryId` has three meanings: an id sets it, `null` takes it away, and leaving it out keeps it.
That is why the service tests for `undefined` instead of using `??`, which treats `null` and `undefined` alike.

## Sizes

An item can have a t-shirt size: `x-small`, `small`, `medium`, `large` or `x-large`, or none (`null`). The five
values are one `z.enum` in `shared/src/schemas/work-item.ts`, so the database column, the tRPC and REST inputs and the
web picker all come from it. `web/src/size-labels.ts` gives each size its wording, as a `Record` over every size,
and the card shows it as a small `XS` to `XL` tag.

A size works like `categoryId` in an update: a value sets it, `null` takes it away, and leaving it out keeps it. The
service also counts a size change when it decides whether anything changed, so a size-only edit is saved.

The column has no `check` on its values, for the same reason as a category colour: SQLite cannot change one
without rebuilding the table, and `WorkItemSchema` checks every row as it is read.

## Assigned to

An item can say who it is for: a name of 1 to 50 characters (`AssignedToSchema` in `shared`, trimmed), or `null` for
no one. It is free text, because there is one account and so no list of people to pick from. Which names to offer
comes from the items themselves: `web/src/assignee-names.ts` collects the names already on the board and in the
archive, and the box offers them in a `<datalist>` so a name is spelt the same on every card. The card and the
archived row show the name as a small tag, and the search matches it (`matchesSearch` in `core`, so the board and
the server agree).

It works like `categoryId` and the size in an update: a value sets it, `null` takes it away, and leaving it out keeps
it. A change to only this value counts as a change, so it is saved and the updated time moves. The text box gives
`''` for no one, and `assignedToFrom` turns a blank box into `null`.

If other people ever get their own sign-in (issue #41), a name typed as text will have to become a link to a user.

## Bills

A bill is stored as its rule (how often, and a day, a week of the month or a day of the week), not as a list of
dates. `dueDatesInMonth` in `core` works out the dates in any month, and a payment is a row for one bill and one
period (the month, or the date for a weekly bill). So any month can be marked paid, and undone, in any order, and
changing a bill's day does not unpay a month.

```
 in the browser   BillsPage --> bill.calendar({ month, today })  --> BillCalendar, BillEntryCard
                  SignedInApp --> bill.calendar(this month) --> the count on the tab
 core             bill-service.getCalendar --> entriesInMonth(bills, payments, month, today)
                  bill-schedule.dueDatesInMonth, isLate
```

`today` is the browser's date, `YYYY-MM-DD`, sent with each read. The server never asks its own clock, so its time
zone cannot move a bill to another day, and a test says what day it is.

## Searching

```
 in the browser   SearchBar --> BoardPage state --> filterBoard(board) --> matchesSearch (core)
 over REST        GET /api/items?text=paint&includeArchived=true
                  work-item-routes.ts  query checked against WorkItemSearchSchema
                  work-item-service.ts searchWorkItems --> matchesSearch (core)
```

The web app sends nothing as you type: it already holds the whole board, and the archive once "include archive"
asks for it. Both ways use the same function, so they cannot disagree.

While the board is narrowed it cannot be reordered, because "second in the column" would count cards you cannot
see. Moving a card to another column still works: it goes to the end.

## One server in a deployment

```
 development                              deployment
 browser --> Vite :5173 --> API :3000     browser --> API :3000
             (pages)        (/trpc)                    /            the built web app (WEB_DIR)
                                                       /trpc, /api  as before
```

`pnpm --filter @personalkanban/web build` writes the page and its script to `apps/web/dist`. With `WEB_DIR`
naming that folder, `server.ts` serves it. Nothing in the web app changes: it asks for `/trpc` on whatever
address the page came from.

| Setting       | Why                                                                                                                                                                                                  |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WEB_DIR`     | Which folder to serve. A folder without `index.html` stops the server at startup                                                                                                                     |
| `TRUST_PROXY` | A proxy that handles HTTPS talks plain HTTP to the server. With this on, its `X-Forwarded-Proto` is believed, and the cookie is marked `Secure`. Off by default, because anyone can send that header |

`shutdown.ts` closes the server on Ctrl+C or when a container is stopped, so requests in progress finish and the
database is closed.

### In Docker

```
 docker compose up
   image   Node 22, the API's TypeScript (run by tsx, not compiled), apps/web/dist
   port    8080 on the machine --> 3000 in the container
   volume  data --> /data/kanban.db      stays when the container is replaced
```

The `Dockerfile` builds in stages: one builds the web app with all the packages, one installs only what the API
runs with, and the final image takes the results of both. The server runs as an ordinary user, not root, and a
health check asks `/health` every minute.

`npm run backup` in the container (`pnpm backup` outside it) copies the database with SQLite's backup
interface, which gives a whole copy while the server is writing. See [DEPLOYMENT.md](DEPLOYMENT.md).

## Running it

`pnpm dev` starts both apps. The web app is at http://localhost:5173 and the API at http://127.0.0.1:3000
(`/health` returns `{ "status": "ok" }`). Edits reload automatically: the API restarts and the browser
refreshes, and the board is still there. See `docs/ENVIRONMENT.md` for setup.
