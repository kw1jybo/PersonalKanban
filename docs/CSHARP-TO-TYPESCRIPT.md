# C# to TypeScript

A reference for reading this codebase with C# habits. It maps the pieces this project uses to their C# equivalents.

## The translation table

| C# habit                                                                      | TypeScript equivalent in this project                                                                                                                                                    |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entity or DTO class                                                           | A zod schema, with the type inferred by `z.infer`. The data is a plain object                                                                                                            |
| Record `with` expression                                                      | Object spread: `{ ...item, archivedAt: ... }`                                                                                                                                            |
| Service class with constructor injection                                      | A factory function, `createWorkItemService(deps)`. A class would work too                                                                                                                |
| Interface plus implementing class                                             | `interface WorkItemRepository` plus `class InMemoryWorkItemRepository implements ...`                                                                                                    |
| DI container                                                                  | None. You pass `deps` by hand at the composition root, `apps/api/src/composition.ts`                                                                                                     |
| `Program.cs` registering a singleton                                          | `composition.ts` builds the services once; `makeCreateContext` hands them to every request                                                                                               |
| A connection string in `appsettings.json`, with options validation at startup | `DATABASE_URL` in `.env`, checked with zod in `env.ts`; a bad value stops the server starting                                                                                            |
| The container disposing singletons at shutdown                                | `app.addHook('onClose', services.close)`, registered by hand                                                                                                                             |
| `HttpContext.RequestServices`                                                 | The tRPC context: handlers read `ctx.workItems`                                                                                                                                          |
| `HttpContext.User`                                                            | `ctx.user`, filled from the session cookie by `makeCreateContext`                                                                                                                        |
| `AddAuthentication().AddCookie()`                                             | Written here: a few lines in `fastify-context.ts`, with the same `HttpOnly`, `SameSite` and `Secure`                                                                                     |
| A `Login` action calling `SignInAsync`                                        | `auth.login` calling `ctx.sessionCookie.set(...)`                                                                                                                                        |
| `[Authorize]` on a controller                                                 | `protectedProcedure` instead of `publicProcedure`. It also narrows the type: `ctx.user` is no longer possibly `undefined`                                                                |
| The cookie handler redirecting to a login page                                | The API only answers 401; `query-client.ts` in the browser reacts and shows the sign-in page                                                                                             |
| Swashbuckle and Swagger UI                                                    | `@fastify/swagger` and `swagger-ui`, built from the zod schema on each route                                                                                                             |
| Data annotations or FluentValidation on a request DTO                         | The `body` schema on the route; a failure is a 400 before the handler runs                                                                                                               |
| An area with its own filters (`MapGroup`)                                     | A Fastify plugin: what `restApi` sets up applies only to the routes inside it                                                                                                            |
| `.RequireAuthorization()` on a group                                          | An `onRequest` hook added inside the plugin that holds the routes                                                                                                                        |
| A custom model binder or route constraint                                     | A zod `union` and `transform`: the handler receives `{ boardNumber }` or `{ id }`, already parsed                                                                                        |
| `UseStaticFiles` serving `wwwroot`                                            | `@fastify/static` serving `WEB_DIR`                                                                                                                                                      |
| `UseForwardedHeaders`                                                         | Fastify's `trustProxy`, set by `TRUST_PROXY`                                                                                                                                             |
| `IHostApplicationLifetime.ApplicationStopping`                                | `process.once('SIGTERM', ...)`, in `shutdown.ts`                                                                                                                                         |
| A `Dockerfile` that runs `dotnet publish` in an SDK stage                     | Stages that run `pnpm install` and the web build; the API is not compiled                                                                                                                |
| `SqliteConnection.BackupDatabase`                                             | `database.backup(file)` in `better-sqlite3`                                                                                                                                              |
| `Func<T>` or delegate                                                         | A plain function type: `type Clock = () => Date`                                                                                                                                         |
| Strongly typed ID (`record struct`)                                           | A branded string, `WorkItemId`, minted through `WorkItemIdSchema.parse`                                                                                                                  |
| Exception subclasses                                                          | `DomainError` subclasses (these are classes, as in C#)                                                                                                                                   |
| Unit test class with `[SetUp]`                                                | `describe` plus `beforeEach`                                                                                                                                                             |
| `[Theory]` with `[InlineData]`                                                | `it.each(values)('name %s', ...)`                                                                                                                                                        |
| `Enumerable.Range(0, 7).Select(...)`                                          | `Array.from({ length: 7 }, (_, i) => ...)`                                                                                                                                               |
| `Take(n)` and `Skip(n)`                                                       | `slice(0, n)` and `slice(n)`; both return new arrays                                                                                                                                     |
| `List.Insert`, but without mutating                                           | `toSpliced(index, 0, item)`; plain `splice` changes the array in place                                                                                                                   |
| `Select((x, i) => ...)`                                                       | `map((x, i) => ...)`                                                                                                                                                                     |
| `OrderByDescending().ThenByDescending()`                                      | `toSorted((a, b) => b.title.localeCompare(a.title) \|\| b.position - a.position)`: a tie gives `0`, so `\|\|` tries the next key                                                         |
| A class library shared by server and client (Blazor WebAssembly)              | `packages/core` is plain TypeScript, so the browser imports `applyMove` from it. The server and the screen run the same reorder rules                                                    |
| A DTO that is not yet validated, and the domain object you build from it      | `z.input` and `z.infer` of one schema. tRPC types `mutate` arguments as the input (a plain `string` id); `MoveWorkItemInputSchema.parse(variables)` gives the output with the branded id |
| EF Core, or Dapper                                                            | Kysely: a typed query builder. You write the query, as with Dapper, and the compiler checks the table and column names, as with LINQ. Nothing tracks changes                             |
| `DbContext` with its `DbSet<T>` properties                                    | `interface Database { workItems: WorkItem; ... }`, a type only. The `Kysely<Database>` object is what you query                                                                          |
| `[Column("board_number")]` or a naming convention                             | `CamelCasePlugin`: `boardNumber` in code is `board_number` in the database                                                                                                               |
| EF migrations and `Database.Migrate()`                                        | Hand-written files with an `up` function, listed in `migrate.ts` and run by `migrateToLatest(db)`, which `composition.ts` calls at startup. Nothing is generated from the model          |
| Materialized entities you trust                                               | `WorkItemSchema.parse(row)` on every read: the row type is only a compile-time claim                                                                                                     |
| `BeginTransaction`, `Commit`, `Rollback`                                      | `db.transaction().execute(async (transaction) => ...)`: commits when the function returns, rolls back if it throws                                                                       |
| `using` or `Dispose` for a connection                                         | `await db.destroy()`, called by hand                                                                                                                                                     |
| An abstract test class with an abstract factory method                        | `describeWorkItemRepository(name, makeRepository)`: a function that declares the tests, called once per implementation                                                                   |
| ASP.NET Identity with cookie authentication                                   | Written here: `createAuthService(deps)` in `core`, with sessions stored through a repository                                                                                             |
| `IPasswordHasher<T>`                                                          | `interface PasswordHasher { hash; verify }` in `core`, implemented with `scrypt` in `apps/api`                                                                                           |
| A response DTO that leaves out `PasswordHash`                                 | `UserSchema.omit({ passwordHash: true })`, and parse with it before replying                                                                                                             |
| `mock.Verify(..., Times.Once)`                                                | `vi.spyOn(object, 'method')`, then `toHaveBeenCalledExactlyOnceWith(...)`                                                                                                                |
| `RandomNumberGenerator.GetBytes(32)`                                          | `randomBytes(32)` from `node:crypto`                                                                                                                                                     |
| `CryptographicOperations.FixedTimeEquals`                                     | `timingSafeEqual`, which throws if the lengths differ                                                                                                                                    |
| A console project in the solution that reuses the DI setup                    | `set-password.ts`, which calls the same `createAppServices`                                                                                                                              |
| `Console.ReadKey(intercept: true)` for a password                             | No such call: `prompter.ts` gives `readline` an output that can be muted                                                                                                                 |
| Wrapping a callback API in a `TaskCompletionSource`                           | `new Promise((resolve, reject) => ...)` around `scrypt`                                                                                                                                  |

## Two shifts that explain most of it

1. **Think data in, data out.** Most of the code is functions that take a plain object and return a plain object,
   and the types describe those shapes. Objects don't carry behavior. Behavior lives in functions next to them,
   like `getBoard`.
2. **Validation happens at the edges.** In C# the deserializer produces typed objects you can trust. Here, JSON
   enters at the API boundary, zod checks it once, and after that the types are trusted all the way through
   `core`. The database is an edge too, so rows are parsed as they are read.

## Objects are shapes, not classes

- A `WorkItem` is a description of the shape an object must have. It exists only at compile time. At runtime
  there is only a plain object with those keys.
- Dates are ISO strings, because the item has to survive being turned into JSON on its way to the browser. A
  `Date` doesn't survive that trip.
- A brand such as `WorkItemId` is compile-time only. At runtime it is just a string.
- Plain objects are mutable reference types, like C# classes. That is why the repository copies items on `save`
  and on every read. A shallow `{ ...item }` is a full copy while every field is a string, a number or `null`.
- `toStrictEqual` compares by value, like C# record equality.

## Branded types (strongly typed IDs)

In C# you would write `readonly record struct WorkItemId(Guid Value)` so that a `UserId` can't be passed where a
`WorkItemId` is expected. TypeScript has no such wrapper. A **brand** gives the same protection with no wrapper
object: the value stays a plain string at runtime, and the compiler carries a label for it.

```ts
export const WorkItemIdSchema = z.string().min(1).brand<'WorkItemId'>();
export type WorkItemId = z.infer<typeof WorkItemIdSchema>;

const id = WorkItemIdSchema.parse('abc'); // a WorkItemId
const raw: WorkItemId = 'abc'; // compile error: a plain string is not a WorkItemId
```

- **Where the label goes:** the string inside `brand<'WorkItemId'>()` names the brand. Use one name per type.
- **The only normal way to get one is `parse`.** That is also where the rules run (`min(1)` above). In tests,
  `makeWorkItem({ id: 'item-1' })` parses for you.
- **Any type can be branded,** not just strings. `WorkItemNumberSchema` is a branded integer:
  `z.int().min(1).brand<'WorkItemNumber'>()`.
- **Different brands don't mix.** A `UserId` is not a `WorkItemId`, even though both are strings.
- **Brands cost nothing at runtime,** and nothing checks them at runtime either. `'abc' as WorkItemId` compiles,
  which is why `as` is banned outside tests. JSON loses the brand, so a value arriving over the network must be
  parsed again at the edge.
- **Brands stack.** `.brand<'Email'>().brand<'Verified'>()` carries both labels. A value with both works wherever
  either is wanted, but not the other way round. Think of brands as a set of tags, not a tree: the order does
  not matter, and a brand does not require another one underneath. Nothing in this project needs stacking yet.
- Don't hand-write the type (`string & { __brand: ... }`). Infer it from the schema, as with every other type.

## Small things that tripped us up

| In C# you would expect...                       | In TypeScript                                                                                                                                                    |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title ?? existing.Title`                       | The same, with `??`. It falls back only for `null` and `undefined`. `\|\|` also replaces `''` and `0`, so `notes \|\| old` would ignore `notes: ''`.             |
| Deserializer ignores unknown JSON properties    | zod does the same: unknown keys are dropped silently. `create` with `position: 5` just ignores it.                                                               |
| One type per class                              | A schema with `.default(...)` has two types: `z.infer` is what you have after parsing (default filled in), `z.input` is what a caller may send (field optional). |
| `(a, b) = Method();` deconstruction             | `({ a, b } = fn());` needs parentheses around the whole line when assigning to existing variables, because a statement starting with `{` is read as a block.     |
| Grabbing a method group from an instance        | Destructuring `setNow` from an object whose type says `setNow(d: Date): void` trips the `unbound-method` lint rule. Declare it as `setNow: (d: Date) => void`.   |
| `Assert.Equal(expected with { X = 1 }, actual)` | `expect(actual).toStrictEqual({ ...original, x: 1 })`. Comparing the whole object shows every differing field at once, and covers fields added later.            |
| `list[4]` returns an item or throws             | A bad index returns `undefined`, so with `noUncheckedIndexedAccess` the type is `WorkItem \| undefined`. Tests use `th.itemAt(column, 4)`, which throws.         |
| `const` protects the list                       | `const` only stops reassigning the variable, like a `readonly` field. The array and its objects can still change.                                                |
| A negative index throws                         | `toSpliced(-1, 0, x)` counts from the end, so it inserts before the last item. Clamp first.                                                                      |
| Each test gets fresh data automatically         | An array built in the body of `describe` is shared by every test in it. Build it in `beforeEach`, or one test's damage can hide a bug from the next.             |
| `using static` for test helpers                 | The reverse: `import * as th from './test-fixtures'` keeps a `th.` prefix on every helper (allowed for fixtures only).                                           |
| `await Assert.ThrowsAsync<T>(...)`              | `await expect(promise).rejects.toThrow(/part of the message/)`. Keep the `await`, or the test does not wait for the check.                                       |

## One thread, and still a race

ASP.NET runs requests on many threads. Node runs your code on one, so two pieces of code never run at the same
instant. They do take turns, though: at every `await` another request can run. "Read, decide, save" with an
`await` in between can therefore race, as it does in C#.

There is no `lock`. Code between two `await`s cannot be interrupted, so a counter needs no `Interlocked`. To keep
others out **across** `await`s, this project chains promises (`packages/core/src/task-queue.ts`).

| C#                                         | TypeScript                                                                                          |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `Task<T>`                                  | `Promise<T>`                                                                                        |
| `SemaphoreSlim(1, 1)` with `WaitAsync`     | `createTaskQueue()`: each task is chained onto the one before. Unlike the semaphore, it keeps order |
| `Release()` in a `finally`                 | Nothing to release. The next task is chained onto a copy that swallows the error                    |
| `TaskCompletionSource`                     | `new Promise((resolve) => ...)`, keeping `resolve` to call later (`makeGate` in the queue's tests)  |
| `Task.FromResult(x)`, `Task.FromException` | `Promise.resolve(x)`, `Promise.reject(error)`                                                       |
| `Task.WhenAll`                             | `Promise.all`, which rejects at the first failure without waiting for the rest                      |
| `Task.WhenAll`, then inspecting every task | `Promise.allSettled`: waits for all and reports each as fulfilled or rejected                       |
| A cold task, started when you choose       | A function that returns the promise, `() => Promise<T>`. A promise itself is already running        |

## Watching a call: `vi.spyOn`

Some behaviour cannot be seen in the result. An unknown username should still hash the password, but the error is
the same either way, so the test has to watch `hash` itself. By hand, that is:

```ts
const calls: string[] = [];
const realHash = passwordHasher.hash;
passwordHasher.hash = (password) => {
  calls.push(password); // write down the call
  return realHash(password); // then do the real work
};
```

`vi.spyOn(passwordHasher, 'hash')` is the short form. It works without an interface or a `virtual` method,
because a method is just a property holding a function.

- It records only calls made **after** it is set up.
- The code under test must call through the object (`deps.passwordHasher.hash(...)`). A function saved in a
  variable earlier is still the original.
- `.mockImplementation(...)` replaces the behaviour, like Moq's `Setup`.

## Classes in TypeScript

- Classes support fields, constructors, methods, `extends`, `implements`, `static`, accessors and abstract classes.
- `public`, `private`, `protected` and `readonly` work as in C#. A parameter property such as
  `constructor(private readonly repo: WorkItemRepository) {}` declares and assigns a field in one step.
- Interfaces are structural. A class satisfies an interface if it has the right members, even without
  `implements`. `implements` only asks the compiler to check, and it points the error at the class.
- `private` is compile-time only. Use `#field` for real runtime privacy.
- `this` can go missing. Passing `repo.save` around as a bare function loses `this`. Closures don't have this
  problem.

## What stays the same

Dependency injection, interfaces, repository and service layers, and testing against a contract all carry over.
What changes is the syntax and the default building block: a function and a plain object, not a class.

## When VS Code shows errors that may not exist

The editor checks your code with its own long-running processes, which can fall behind the files on disk, much
like stale IntelliSense errors in Visual Studio. The command line starts fresh each time, so trust it.

**First, find out whether the error is real.** From the repository root:

```powershell
pnpm typecheck
```

```powershell
pnpm lint
```

If either reports the error, it is real: fix the code. If both are clean, the editor is stale. Try these in
order, and stop when the error goes. Commands are run from the Command Palette (`Ctrl+Shift+P`) with a `.ts`
file open.

1. **Restart the process that reported it.** The Problems panel labels each error with its source:
   - `ts(2345)` comes from TypeScript: run **TypeScript: Restart TS Server**.
   - `eslint(...)` comes from ESLint: run **ESLint: Restart ESLint Server**.
2. **Did a package or dependency change** (a new workspace, a new `exports` entry, a branch switch)? Run
   `pnpm install`, then restart both servers.
3. **Check the TypeScript version.** VS Code ships its own, which may not match the project's. Run
   **TypeScript: Select TypeScript Version** and pick **Use Workspace Version**.
4. **Run Developer: Reload Window.** This restarts every extension, like closing and reopening the solution.
5. **Check which folder is open.** Open `PersonalKanban` itself, not its parent or one of its subfolders, so the
   tools find the right `tsconfig.json` and `eslint.config.js`.
