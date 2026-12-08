import SQLite from 'better-sqlite3';

/**
 * Copies a database to a new file. It uses SQLite's backup interface, so the copy is whole even while the
 * server is writing; copying the file by hand could catch it halfway through a write.
 */
export async function backupDatabase(source: string, destination: string): Promise<void> {
  const database = new SQLite(source, { readonly: true, fileMustExist: true });
  try {
    await database.backup(destination);
  } finally {
    database.close();
  }
}
