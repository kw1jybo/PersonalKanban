# C# to TypeScript

A reference for reading this codebase with C# habits. It maps the pieces this project uses to their C# equivalents.

## The translation table

| C# habit                                                                 | TypeScript equivalent in this project                                                                                                                                                    |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entity or DTO class                                                      | A zod schema, with the type inferred by `z.infer`. The data is a plain object                                                                                                            |
| Record `with` expression                                                 | Object spread: `{ ...item, archivedAt: ... }`                                                                                                                                            |
| Service class with constructor injection                                 | A factory function, `createWorkItemService(deps)`. A class would work too                                                                                                                |
| Interface plus implementing class                                        | `interface WorkItemRepository` plus `class InMemoryWorkItemRepository implements ...`                                                                                                    |
| DI container                                                             | None. You pass `deps` by hand at the composition root, `apps/api/src/composition.ts`                                                                                                     |
| `Program.cs` registering a singleton                                     | `composition.ts` builds the one service; `makeCreateContext` hands it to every request                                                                                                   |
| `HttpContext.RequestServices`                                            | The tRPC context: handlers read `ctx.workItems`                                                                                                                                          |
| `Func<T>` or delegate                                                    | A plain function type: `type Clock = () => Date`                                                                                                                                         |
| Strongly typed ID (`record struct`)                                      | A branded string, `WorkItemId`, minted through `WorkItemIdSchema.parse`                                                                                                                  |
| Exception subclasses                                                     | `DomainError` subclasses (these are classes, as in C#)                                                                                                                                   |
| Unit test class with `[SetUp]`                                           | `describe` plus `beforeEach`                                                                                                                                                             |
| `[Theory]` with `[InlineData]`                                           | `it.each(values)('name %s', ...)`                                                                                                                                                        |
| `Enumerable.Range(0, 7).Select(...)`                                     | `Array.from({ length: 7 }, (_, i) => ...)`                                                                                                                                               |
| `Take(n)` and `Skip(n)`                                                  | `slice(0, n)` and `slice(n)`; both return new arrays                                                                                                                                     |
| `List.Insert`, but without mutating                                      | `toSpliced(index, 0, item)`; plain `splice` changes the array in place                                                                                                                   |
| `Select((x, i) => ...)`                                                  | `map((x, i) => ...)`                                                                                                                                                                     |
| `OrderByDescending().ThenByDescending()`                                 | `toSorted((a, b) => b.title.localeCompare(a.title) \|\| b.position - a.position)`: a tie gives `0`, so `\|\|` tries the next key                                                         |
| A class library shared by server and client (Blazor WebAssembly)         | `packages/core` is plain TypeScript, so the browser imports `applyMove` from it. The server and the screen run the same reorder rules                                                    |
| A DTO that is not yet validated, and the domain object you build from it | `z.input` and `z.infer` of one schema. tRPC types `mutate` arguments as the input (a plain `string` id); `MoveWorkItemInputSchema.parse(variables)` gives the output with the branded id |

## Two shifts that explain most of it

1. **Think data in, data out.** Most of the code is functions that take a plain object and return a plain object,
   and the types describe those shapes. Objects don't carry behavior. Behavior lives in functions next to them,
   like `getBoard`.
2. **Validation happens at the edges.** In C# the deserializer produces typed objects you can trust. Here, JSON
   enters at the API boundary, zod checks it once, and after that the types are trusted all the way through
   `core`.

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
