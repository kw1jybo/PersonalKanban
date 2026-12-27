import type { Category, WorkItem } from '@personalkanban/shared';
import type { AuthDatabase } from '@kw1/tools-ts/sqlite';
import SQLite from 'better-sqlite3';
import { CamelCasePlugin, Kysely, SqliteDialect } from 'kysely';

/**
 * The tables, as Kysely sees them.
 *
 * `workItems` is typed as `WorkItem` itself, so the table's shape comes from the zod schema in `shared`
 * and there is no second description to keep in step. The names are camelCase here and snake_case in the
 * database (`boardNumber` is `board_number`); the `CamelCasePlugin` in `openDatabase` converts both ways.
 */
export interface Database extends AuthDatabase {
  workItems: WorkItem;
  categories: Category;
  /** One row, with `id` 1: the last board number handed out. */
  boardCounter: { id: number; lastNumber: number };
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
