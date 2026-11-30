# Slice 2c checklist (temporary)

Working checklist for Milestone 2, slice 2c. Delete this file before the PR is merged.

**Goal (from `PLAN.md`):** `workItem.board` and `workItem.create` through the API, and a column per state with an
add form in `web`. **Done when:** you can add an item in the browser and see it in a column.

Branch: `Stage2c`, cut from `master`. No new dependencies, so no `ENVIRONMENT.md` change (`node:crypto` ships with Node).

## Decisions (proposed: change any before starting)

- **How handlers reach the service:** put it on the tRPC context (`ctx.workItems`), the way `userId` is already
  there. `createContext` closes over one service that `buildServer` creates. The alternative, a module-level
  singleton, makes tests share state and can't be swapped.
- **Composition root:** a new `apps/api/src/composition.ts` builds the real service: `InMemoryWorkItemRepository`,
  `() => new Date()`, and `() => WorkItemIdSchema.parse(randomUUID())`. It is the only place that knows the real
  implementations, like `Program.cs` registering services. `buildServer` accepts an optional service so tests can
  supply their own.
- **Not in `index.ts`:** `apps/api/src/index.ts` stays a type-only export. `node:crypto` lives in `composition.ts`.
- **One service per server:** the data lives and dies with the `buildServer` call, so each test gets a clean store
  and the real app resets on restart (as `PLAN.md` says for this milestone).
- **Add form:** a title field and a state select (default `backlog`). Notes arrive with edit in 2d.
- **The greeting demo:** the `hello.greet` API and its tests stay. The greeting UI in `App.tsx` is replaced by
  the board.
- **Display number:** cards show `PK-12`. The prefix is display-only, so it is built in `web`, not stored.
- **No new domain errors.** `ConflictError` waits for 2e.

## Part 1: `apps/api`

- [x] `git switch -c Stage2c` from an up-to-date `master`
- [x] **`src/composition.ts`:** `createWorkItemServiceForApp()` (name is yours) returning a `WorkItemService` built
      with the real dependencies above. Check: `WorkItemIdSchema.parse` is how a `randomUUID()` string becomes a
      `WorkItemId`.
- [x] **`src/context.ts`:** add `workItems: WorkItemService` (`import type` from `@personalkanban/core`).
- [x] **`src/fastify-context.ts`:** `createContext` must now know the service. Turn it into a function that takes the
      service and returns the `createContext` function Fastify wants (a closure, like `createWorkItemService`).
- [x] `pnpm typecheck` now fails in `errors.test.ts`, which builds a `Context` by hand
      (`{ userId: undefined }`). The compiler found every place a `Context` is made. Give it a service.
- [x] **`src/work-item-router.ts`:** `workItemRouter` with
  - `board`: a query, `.output(BoardSchema)`, calls `ctx.workItems.getBoard()`
  - `create`: a mutation, `.input(CreateWorkItemInputSchema).output(WorkItemSchema)`, calls
    `ctx.workItems.createWorkItem(input)`
- [x] **`src/router.ts`:** mount it as `workItem: workItemRouter` beside `hello`.
- [x] **`src/server.ts`:** `ServerOptions` gets an optional service; use the real one when none is given. Build the
      context from it.
- [x] **Tests** (a fresh `buildServer` per test, so each starts empty; a mutation is `POST` with the JSON body as the input):
  - [x] `workItem.board` on a new server returns all five states, each empty
  - [x] `workItem.create` with only a title returns an item with `state` `backlog`, empty `notes`, `position` 0,
        `boardNumber` 1, and it passes `WorkItemSchema.safeParse`
  - [x] the created item then appears in the right column of `workItem.board`
  - [x] two creates in one column get positions 0 and 1 and numbers 1 and 2
  - [x] a blank title (`'   '`) is rejected with 400, and the board is still empty
  - [x] a title with surrounding spaces is stored trimmed
  - [x] the board response passes `BoardSchema.safeParse`
  - [x] after each test, break the code on purpose (for example, have `create` not call the service) and confirm a
        test fails
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test` pass before starting `web`

## Part 2: `apps/web`

- [x] **`src/Board.tsx`:** `useQuery(trpc.workItem.board.queryOptions())`. One column per state, in the order of
      `WorkItemStateSchema.options`, each with a heading and its cards. Show loading and error states the way
      `App.tsx` does today.
  - Column headings from a `Record<WorkItemState, string>`: adding a sixth state then fails to compile until it has
    a label (the same trick as `Board`).
  - A card shows `PK-{boardNumber}` and the title. Remember `restrict-template-expressions`: `String(n)`.
- [x] **`src/AddItemForm.tsx`:** title input, state select, submit button.
  - Validate with `CreateWorkItemInputSchema.safeParse`, as the greeting form did. Show the problem if it fails.
  - The select gives a `string`. Turn it into a `WorkItemState` with `WorkItemStateSchema.safeParse`, not `as`.
  - `useMutation(trpc.workItem.create.mutationOptions({ onSuccess }))`. On success, refresh the board with
    `queryClient.invalidateQueries(trpc.workItem.board.queryFilter())` and clear the title.
  - Disable the button while the mutation is pending, and show a mutation error if one comes back.
- [x] **`src/App.tsx`:** replace the greeting form with the form and the board.
- [x] Web has Vitest for plain functions only (`parseAddItemForm`); components have no tests (needs jsdom and
      Testing Library). Checked by hand: items in different columns, two in one column in order, a blank title,
      page refresh keeps the items (they live in the API's memory), restarting the API empties the board.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build` (web) pass

## Docs

- [ ] **`docs/FILES.md`:** rows for the new `apps/api` and `apps/web` files, and update the `App.tsx` row
- [ ] **`docs/FLOW.md`:** the greeting example is still true. Add a short section on how `workItem.create` travels,
      and why the service reaches the handler through the context
- [ ] **`docs/PLAN.md`:** record the context and composition-root decision
- [ ] **`docs/CSHARP-TO-TYPESCRIPT.md`:** a row for the composition root (`Program.cs`) if it earns one

## Before the PR

- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm env-doc:check`, `pnpm test` all pass
- [ ] Delete `docs/TEMP-2B-CHECKLIST.md` and this file
- [ ] Commit on `Stage2c`, push, open the PR to `master`

## Later (not in 2c)

- A web test setup (Vitest with Testing Library) once a component has logic worth testing.
- `update` and `move` (2d), archive, restore, delete (2e).
