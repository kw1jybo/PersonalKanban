# PersonalKanban

A self-hostable kanban board built as a TypeScript showcase. The goal is one set of types that flows from
the database to the browser, with no hand-written duplicates.

> A working board with columns, drag and drop, coloured categories, search, an archive, a sign-in, a REST API, and
> a Docker setup for running it at home. The plan, milestone by milestone, is in [docs/PLAN.md](docs/PLAN.md).

## Layout

| Path              | Purpose                                                                                        |
| ----------------- | ---------------------------------------------------------------------------------------------- |
| `packages/shared` | zod schemas and the types inferred from them. The single source of truth.                      |
| `packages/core`   | Plain TypeScript service layer and domain errors. No HTTP or tRPC knowledge.                   |
| `packages/db`     | SQLite storage with Kysely, behind the repository interfaces in `core`.                        |
| `apps/api`        | Fastify server. Two thin layers over `core`: tRPC for the web app and REST for other programs. |
| `apps/web`        | React, Vite and TanStack Query. Talks to the API through the inferred `AppRouter` type.        |

Workspace packages are consumed as TypeScript source (`exports` points at `src/index.ts`), so there is no
build step between packages.

Sign-in, domain errors, backup and shutdown, and the lint, compiler and formatting settings come from
[Kw1ToolsTs](https://github.com/kw1jybo/Kw1ToolsTs), installed from a version tag.

## Running it

With Docker installed, in the project folder:

```sh
docker compose up --detach --build --wait
docker compose exec app npm run set-password
```

Then open http://localhost:8080. [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) covers using it from other devices,
backups and updates.

## Developing

Requires Node 22+ and pnpm 10.

```sh
pnpm install
cp .env.example .env
pnpm set-password   # create your account; the board asks you to sign in
pnpm dev            # API on :3000, web on :5173 (Vite proxies /trpc to the API)
```

The board is stored in `dev.db` at the repository root, created on first run. Set `DATABASE_URL` in `.env` to
use another file.

Other programs can use the REST API under `/api`. With `pnpm dev` running, http://127.0.0.1:3000/api/docs
describes it and lets you try it.

Run `pnpm set-password` again to change the username or password. Doing so signs out every browser.
`pnpm backup` saves a copy of the database in a `backups` folder beside it.

Checks (the same ones CI runs): `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm audit --audit-level high`.

## Type-design notes

- **Strict base config.** `tsconfig.base.json` enables `strict`, `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes` and `noImplicitOverride`. Each package extends it.
- **Types come from zod, not the other way round.** `GreetInput` is `z.infer<typeof GreetInputSchema>`,
  so runtime validation and compile-time types cannot drift apart.
- **Branded `UserId`.** `z.string().brand<'UserId'>()` makes a plain string unassignable where a user id
  is required, so ids can only be created by parsing.
- **Exhaustive error mapping.** `DomainError` subclasses carry a literal `code`. `toTRPCCode` switches
  on it and ends in `assertNever`, so adding a new error type fails compilation until it is mapped.
- **Type-only API entry.** The web app imports only `type { AppRouter }`, so no server code reaches the
  browser bundle. `apps/api/src/index.ts` is deliberately free of Node and Fastify imports.
- **TypeScript 6.0.** TypeScript 7.0 is out, but `typescript-eslint` does not yet support it
  (peer range `<6.1.0`), so the repo pins `~6.0.3`.

## License

MIT
