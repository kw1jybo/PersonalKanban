# Bills

What to build for the Bills tab (issue 38, milestone 8 in `docs/PLAN.md`). The rules are decided. The names,
file layout and slice breakdown below are proposals, written to follow how categories and sizes were built, and they
can change as we go.

## What it is

A **Bills** tab beside Board, Archive and Categories. It records which bills are due and which have been paid, all
by hand, on a month calendar. Nothing is paid by the app.

**Not included:** paying anything, links to payment sites, an autopay flag, bank or card numbers or passwords,
email or phone notifications, and bills as cards on the board.

## The rules

- A bill has a name, an optional amount, optional notes, how often it repeats, when it is due, and the first month
  it applies.
- **How often:** once, weekly, monthly, quarterly or yearly.
- **When:**
  - a date, such as the 15th, for once, monthly, quarterly and yearly bills,
  - a week of the month (1st, 2nd, 3rd, 4th or last), for the same four,
  - a day of the week, for weekly bills.
- A bill is paid only when the user marks it, and a mark can be undone. The amount actually paid can be typed, or
  left blank.
- Each period is paid on its own. December can be paid while November is still unpaid.
- **Late** means the day after the due date, or the day after the Saturday of a week-of-the-month bill.
- **The count** on the tab, such as `Bills (3)`, is the unpaid bills of the current month, late ones included. It
  ignores the month being viewed. Unpaid bills from earlier months are listed above the calendar but not counted.

## Due dates

This is the one rule that needs care, so it is worked through here. It is slice 8a, and it needs no database.

**Dates.** A date is a plain `YYYY-MM-DD` with no time, like `DateOnly` in C#, so no time zone can move a bill to
another day. A month is `YYYY-MM`. Do the arithmetic with `Date.UTC` or whole numbers, never the local time of
`new Date()`.

**A date.** The due day is the given day, or the last day of the month when the month is shorter, so a bill on the
31st is due on 28 February, 29 in a leap year, and 30 April.

**A week of the month.** Weeks are calendar rows, Sunday to Saturday. The partial row at the start of the month is
the 1st week. With `weekday` for the day the month starts on (Sunday is 0), and `days` for its length:

```
week of a day d       = floor((d - 1 + weekday) / 7) + 1
last day of week n    = min(days, n * 7 - weekday)
the "last" week       = the week of the last day, and it ends on `days`
```

A week bill sits on the last day of its week, and is late from the day after. The 4th week always exists, since a
month has at least four rows, and in a four-row month it is also the last.

| Month                          | 1st week | 3rd week | 3rd week bill sits on | Late from |
| ------------------------------ | -------- | -------- | --------------------- | --------- |
| December 2026 (starts Tuesday) | 1 to 5   | 13 to 19 | the 19th              | the 20th  |
| August 2026 (starts Saturday)  | 1 only   | 9 to 15  | the 15th              | the 16th  |
| February 2027 (starts Monday)  | 1 to 6   | 14 to 20 | the 20th              | the 21st  |

**Which months.** A monthly bill falls in every month from its first month. A quarterly bill falls every third month
from it, and a yearly bill in the same month each year. A one-off bill falls in its first month only. A weekly bill
falls on its day of the week in every week from the start of its first month.

**Today is passed in.** The functions take `today` as an argument, so a test says what day it is and nothing waits
on the clock. In the app it comes from the browser.

**Proposed functions in `core`** (no state, no clock, no storage):

| Function                        | What it does                                                                     |
| ------------------------------- | -------------------------------------------------------------------------------- |
| `dueDatesInMonth(bill, month)`  | Each time the bill is due in that month: the day it sits on and the period it is |
| `isLate(dueOn, today)`          | True from the day after `dueOn`                                                  |
| `daysInMonth`, `weekdayOfFirst` | The small calendar helpers the two above need                                    |

## The data

Proposed shapes, all as zod schemas in `packages/shared/src/schemas/bill.ts` with the types inferred, as for
categories.

| Schema           | Shape                                                                                                                                                                         |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BillIdSchema`   | A branded string, like `CategoryId`                                                                                                                                           |
| `BillSchema`     | `id`, `name` (trimmed, 1 to 60), `amountCents` (whole number, 0 or more, or `null`), `notes`, `frequency`, `due`, `firstMonth` (`YYYY-MM`), and, if we choose it, `lastMonth` |
| `BillDueSchema`  | One of `{ kind: 'day', day: 1 to 31 }`, `{ kind: 'week', week: 1, 2, 3, 4 or 'last' }`, `{ kind: 'weekday', weekday: 0 to 6 }`                                                |
| `PaymentSchema`  | `id`, `billId`, `period`, `paidOn` (date), `amountCents` (or `null`)                                                                                                          |
| Input and output | Create and update inputs for a bill, `MarkPaidInput`, `UndoPaidInput`, and what the calendar query returns                                                                    |

Rules the schemas should hold, so no page or service has to check them again:

- `weekday` goes only with weekly bills, and `day` and `week` never do. A `superRefine` or a union keeps the pair
  from being wrong.
- `lastMonth`, when there is one, is not before `firstMonth`.

**A payment names the period it covers**, not the exact due date: the month (`YYYY-MM`) for a once, monthly,
quarterly or yearly bill, and the date (`YYYY-MM-DD`) for a weekly bill. That way changing a bill's day from the
15th to the 20th does not turn a month that was paid back into an unpaid one.

**Amounts** are whole cents, never a decimal, so there is no rounding to go wrong.

## Layer by layer

| Package        | New files (proposed)                                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `shared`       | `src/schemas/bill.ts`, and its exports in `index.ts`                                                                   |
| `core`         | `bill-schedule.ts` (the pure rules), `bill-repository.ts`, `in-memory-bill-repository.ts`, `bill-service.ts`           |
| `core` (tests) | `test/bill-repository.contract-test.ts`, exported from `package.json` as `./bill-repository-contract`                  |
| `db`           | `migrations/006-create-bills.ts`, `sqlite-bill-repository.ts`, a line in `migrate.ts` and in `database.ts`             |
| `api`          | `bill-router.ts`, `bill-routes.ts`, wiring in `composition.ts`, `router.ts` and `rest-api.ts`                          |
| `web`          | `BillsPage.tsx`, `BillCalendar.tsx`, `BillDetails.tsx`, `BillForm.tsx`, and the tab and its count in `SignedInApp.tsx` |

**Service operations.** `createBill`, `updateBill`, `deleteBill`, `markPaid`, `undoPaid`, and two reads: one for a
month's calendar, with each bill's due dates and whether each is paid, and one for the unpaid bills of earlier
months. Both reads take `today`.

**The write queue.** Marking and undoing are read-then-write, so the bill service shares the one write queue with
the work item and category services, as the category service does.

**The tables** (`006-create-bills`): `bills`, and `payments` with one row per bill and period. The migration keeps
its own copy of any list of values, as the earlier migrations do. No foreign keys, matching the others: the
service removes a bill's payments when it deletes the bill.

**API.** tRPC procedures under `bill.*`, and REST routes under `/api/bills`, with the same zod schemas as the
bodies. Unknown ids answer 404, and a bad `period` for the bill answers 400.

**The page.**

- A month calendar with `‹` and `›` to change month, each bill on its day: `✓` paid, `○` not yet due, `!` late.
- Clicking a day or an entry opens its details below: name, amount, notes and status, with **Mark paid**, **Undo**
  and **Edit**.
- Unpaid bills from earlier months in a list above the calendar.
- An add and edit form, with the first month defaulting to the current one.
- The tab reads `Bills (n)`, with `n` the unpaid bills of the current month.

## Slices

Each slice is one pull request, and each leaves the app working.

### 8a: the due-date rules

- [ ] `bill-schedule.ts` with `dueDatesInMonth`, `isLate` and the calendar helpers.
- [ ] Tests that name `today` themselves. At least: the 31st in each short month and in a leap February, the 1st to
      4th and last weeks in December 2026, August 2026 and February 2027, a month with four rows, a bill whose month
      is before its `firstMonth`, quarterly, yearly, once, and weekly bills across a month boundary.

A good slice to write by hand, since it is plain functions with no framework.

### 8b: storage

- [ ] The schemas in `shared`, with tests for each rule listed above.
- [ ] The repository interface, the in-memory repository, the contract test, and the service with its tests (mark,
      undo, mark twice, delete removes payments, an unknown id).
- [ ] The `006` migration, the SQLite repository, and a migration test that an existing database keeps its items.

### 8c: the API

- [ ] The tRPC router and the REST routes, with tests for a signed-out caller, a bad body, an unknown id, and marking
      a payment on a bill and then undoing it.

### 8d: the page

- [ ] The tab, the calendar, the details panel, the form and the earlier-months list.
- [ ] The count on the tab, with a test for what it counts (this month only, paid ones left out, late ones in).
- [ ] The form parser, tested like the other form parsers.
- [ ] A look in the browser: change month, add each kind of bill, mark and undo, and check the count.

## Open points

- **Deleting a bill.** Proposed: ask first, then remove the bill and its payments together.
- **Ending a bill.** Proposed: an optional `lastMonth`, so a finished bill keeps its history and stops appearing.
  There is no pause switch.
- **The tab at zero.** Whether it reads `Bills (0)` or just `Bills` when nothing is unpaid this month.
- **One query or two** for the calendar and the earlier-months list. Two is simpler to test, one saves a request.
- **Recurring tasks** ([issue 32](https://github.com/kw1jybo/PersonalKanban/issues/32)) also needs "when is this
  next?". The week and date rules in 8a should be written so that issue can reuse them.
