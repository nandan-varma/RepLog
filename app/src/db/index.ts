import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import * as schema from './schema';

/** Set when the database file can't be opened; the root layout shows a recovery screen instead of crashing on import. */
export let dbOpenError: Error | undefined;

function open(): SQLiteDatabase {
  try {
    const sqlite = openDatabaseSync('replog3.db', { enableChangeListener: true });
    sqlite.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    return sqlite;
  } catch (e) {
    dbOpenError = e as Error;
    // Never queried: the root layout stops at the error screen.
    return undefined as unknown as SQLiteDatabase;
  }
}

export const db = drizzle(open(), { schema });
