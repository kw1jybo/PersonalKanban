# Bills

The Bills tab (issue 38, milestone 8 in `docs/PLAN.md`): what it does, the rules it follows, and where each part
lives. It is built. The rules were decided first, and this follows how categories and sizes were built.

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

**Functions in `core`** (`bill-schedule.ts` and `bill-calendar.ts`: no state, no clock, no storage):

| Function                                                | What it does                                                                                        |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `dueDatesInMonth(bill, month)`                          | Each time the bill is due in that month: the day it sits on and the period a payment covers         |
| `isLate(dueOn, today)`                                  | True from the day after `dueOn`                                                                     |
| `daysInMonth`, `weekdayOfFirst`, `monthOf`, `addMonths` | The small calendar helpers; the web page uses them too, so it draws a month as the server counts it |
| `entriesInMonth(bills, payments, month, today)`         | Every due date in the month, each paid, late or not yet due, in date order                          |
| `unpaidEntriesBefore(bills, payments, month, today)`    | Every unpaid due date before the month, oldest first                                                |

## The data

All zod schemas in `packages/shared/src/schemas/bill.ts`, with the types inferred, as for categories.

| Schema            | Shape                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `BillIdSchema`    | A branded string, like `CategoryId`                                                                                                                                      |
| `BillSchema`      | `id`, `name` (trimmed, 1 to 60), `amountCents` (whole number, 0 or more, or `null`), `notes`, `frequency`, `due`, `firstMonth` (`YYYY-MM`), `lastMonth` or `null`        |
| `BillDueSchema`   | One of `{ kind: 'day', day: 1 to 31 }`, `{ kind: 'week', week: 1, 2, 3, 4 or 'last' }`, `{ kind: 'weekday', weekday: 0 to 6 }`                                           |
| `PaymentSchema`   | `billId`, `period`, `paidOn` (date) and `amountCents` (or `null`): one row for each bill and period                                                                      |
| `BillEntrySchema` | One time a bill is due: the bill, its `period`, the day it sits on (`dueOn`), a `status` of `paid`, `late` or `upcoming`, and its payment or `null`                      |
| Inputs            | `CreateBillInput`, `UpdateBillInput` (the whole bill: every field is sent), `BillIdInput`, `MarkPaidInput`, `UndoPaidInput`, and `today` with the month for the calendar |

Rules the schemas hold, so no page or service has to check them again:

- `weekday` goes only with weekly bills, and `day` and `week` never do.
- `lastMonth`, when there is one, is not before `firstMonth`.

**A payment names the period it covers**, not the exact due date: the month (`YYYY-MM`) for a once, monthly,
quarterly or yearly bill, and the date (`YYYY-MM-DD`) for a weekly bill. That way changing a bill's day from the
15th to the 20th does not turn a month that was paid back into an unpaid one.

**Amounts** are whole cents, never a decimal, so there is no rounding to go wrong. The web page reads and writes them
as dollars and cents, working on the text.

## Layer by layer

| Package        | Files                                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shared`       | `src/schemas/bill.ts`, and its exports in `index.ts`                                                                                                    |
| `core`         | `bill-schedule.ts`, `bill-calendar.ts` (the pure rules), `bill-repository.ts`, `payment-repository.ts`, their in-memory versions, `bill-service.ts`     |
| `core` (tests) | `test/bill-repository.contract-test.ts` and `payment-repository.contract-test.ts`, exported from `package.json`                                         |
| `db`           | `migrations/006-create-bills.ts`, `sqlite-bill-repository.ts`, `sqlite-payment-repository.ts`, a line in `migrate.ts`                                   |
| `api`          | `bill-router.ts`, `bill-routes.ts`, wiring in `composition.ts`, `router.ts`, `context.ts` and `rest-api.ts`                                             |
| `web`          | `BillsPage.tsx`, `BillCalendar.tsx`, `BillEntryCard.tsx`, `BillList.tsx`, `BillRow.tsx`, `BillForm.tsx`, and the tab and its count in `SignedInApp.tsx` |

**Service operations.** `listBills`, `createBill`, `updateBill`, `deleteBill`, `markPaid`, `undoPaid`, and two reads:
`getCalendar` for a month, with each bill's due dates and whether each is paid, and `listEarlierUnpaid`. Both reads
take `today`.

- A payment is refused unless the period is one the bill is due for, so a month a quarterly bill skips, or a date that
  is not the weekly bill's day, answers 400.
- Marking a period that is already paid replaces the payment, which is how an amount is corrected.
- Undoing a period that was not paid does nothing, so a second click does no harm.
- Replacing a bill keeps its payments. Deleting one removes the bill first and then its payments.

**The write queue.** Marking and undoing are read-then-write, so the bill service shares the one write queue with
the work item and category services, as the category service does.

**The tables** (`006-create-bills`): `bills`, with `due` stored as JSON because it is one of three shapes, and
`payments`, with one row for each bill and period (its primary key). The migration keeps its own copy of any list of
values, as the earlier migrations do. No foreign keys, matching the others.

**API.** tRPC procedures under `bill.*`, and REST routes, with the same zod schemas as the bodies. Unknown ids answer
404 and a bad body or period answers 400.

| REST route                               | What it does                                      |
| ---------------------------------------- | ------------------------------------------------- |
| `GET /api/bills`                         | The bills, by name                                |
| `POST /api/bills`                        | Create a bill                                     |
| `PUT /api/bills/:id`                     | Replace the fields of a bill                      |
| `DELETE /api/bills/:id`                  | Remove a bill and its payments                    |
| `GET /api/bills/calendar?month=&today=`  | Every time a bill is due in the month             |
| `GET /api/bills/earlier-unpaid?today=`   | Unpaid bills from before the month `today` is in  |
| `PUT /api/bills/:id/payments/:period`    | Mark a period paid (`paidOn` and optional amount) |
| `DELETE /api/bills/:id/payments/:period` | Undo a payment                                    |

**The page.**

- A month calendar with `‹` and `›` to change month, each bill on its day: `✓` paid, `○` not yet due, `!` late. The
  status is also in words, so it never rests on a symbol or a colour alone.
- Choosing a day or an entry opens that day's bills below: name, schedule, expected amount, notes and status, with
  **Mark paid** (an amount can be typed, and the bill's own amount is offered) and **Undo**.
- Unpaid bills from earlier months in a list above the calendar.
- **Your bills**: every bill, including ones not due this month, with Add, Edit and Delete. Delete asks first.
- The tab reads `Bills (n)`, with `n` the unpaid bills of the current month, and plain `Bills` when there are none.

## Slices

Built in order, one commit each. The schemas went into 8a, since the rules need the bill's shape.

### 8a: the due-date rules

- [x] `bill-schedule.ts` with `dueDatesInMonth`, `isLate` and the calendar helpers.
- [x] Tests that name `today` themselves: the 31st in each short month and in a leap February, the 1st to 4th and last
      weeks in December 2026, August 2026 and February 2027, a month with four rows, a bill whose month is before its
      `firstMonth`, quarterly, yearly, once, and weekly bills across a month boundary.

### 8b: storage

- [x] The schemas in `shared`, with tests for each rule listed above.
- [x] The repository interfaces, the in-memory repositories, the contract tests, and the service with its tests (mark,
      undo, mark twice, delete removes payments, an unknown id, a period the bill is not due for).
- [x] The `006` migration, the SQLite repositories, and a migration test that an existing database keeps its items.

### 8c: the API

- [x] The tRPC router and the REST routes, with tests for a signed-out caller, a bad body, an unknown id, and marking
      a payment on a bill and then undoing it.

### 8d: the page

- [x] The tab, the calendar, the details, the form, the list of bills and the earlier-months list.
- [x] The count on the tab, with a test for what it counts (paid ones left out, late ones in), always for the current
      month.
- [x] The form parser, tested like the other form parsers.
- [x] A look in the browser: change month, add a monthly, a weekly and a week-of-the-month bill, mark and undo, and
      check the count.

## Decided while building

- **Deleting a bill:** asks first, then removes the bill and its payments together.
- **Ending a bill:** an optional `lastMonth`, so a finished bill keeps its history and stops appearing. There is no
  pause switch.
- **The tab at zero:** plain `Bills`, with no `(0)`.
- **One query or two:** two, one for the viewed month and one for the earlier unpaid. The tab's count reads the
  current month's calendar, which is the same query when that month is on screen.

## Left for later

- **Recurring tasks** ([issue 32](https://github.com/kw1jybo/PersonalKanban/issues/32)) also needs "when is this
  next?". The week and date rules in `bill-schedule.ts` were written as plain functions so that issue can reuse them.
- A weekly bill from long ago lists every unpaid week in the earlier-months list. Setting its first month near the
  date it matters keeps the list short.
