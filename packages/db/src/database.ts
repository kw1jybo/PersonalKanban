import type { Bill, Category, Payment, Session, User, WorkItem } from '@personalkanban/shared';
import SQLite from 'better-sqlite3';
import { CamelCasePlugin, Kysely, SqliteDialect } from 'kysely';

/**
 * The tables, as Kysely sees them.
 *
 * `workItems` is typed as `WorkItem` itself, so the table's shape comes from the zod schema in `shared`
 * and there is no second description to keep in step. The names are camelCase here and snake_case in the
 * database (`boardNumber` is `board_number`); the `CamelCasePlugin` in `openDatabase` converts both ways.
 */
/** A bill as its table keeps it: `due` is one of three shapes, so it is stored as JSON text. */
export type BillRow = Omit<Bill, 'due'> & { due: string };

export interface Database {
  workItems: WorkItem;
  categories: Category;
  bills: BillRow;
  /** One row for each bill and period. */
  payments: Payment;
  /** One row, with `id` 1: the last board number handed out. */
  boardCounter: { id: number; lastNumber: number };
  /** At most one row: the account. */
  users: User;
  sessions: Session;
}

export type Db = Kysely<Database>;

/**
 * Opens a SQLite database, creating the file if it does not exist. Pass `:memory:` for a throwaway
 * database that lives only as long as the connection. A new database is empty: run `migrateToLatest` before
 * using it. Call `db.destroy()` when finished.
 */
export function openDatabase(filename: string): Db {
  return new Kysely<Database>({
    dialect: new SqliteDialect({ database: new SQLite(filename) }),
    plugins: [new CamelCasePlugin()],
  });
}
