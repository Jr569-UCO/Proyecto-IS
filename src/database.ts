import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

/** Orden canónico padre → hijo de todas las tablas de src/schema.sql. */
export const SCHEMA_TABLES = [
  'users', 'account_suspensions', 'notification_preferences', 'instruments',
  'instrument_rates', 'bookings', 'incidents', 'notifications',
  'contact_messages', 'sessions', 'activity', 'accounting_documents',
] as const;

export function openDatabase(path = ':memory:'): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  return db;
}

/** Validar, modificar recursos y generar avisos forman una sola unidad atómica. */
export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try { const result = work(); db.exec('COMMIT'); return result; }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}
