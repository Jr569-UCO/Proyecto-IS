/** Reinicio explícito y con copia previa, destinado solo a los datos ficticios. */
import { backup } from 'node:sqlite';
import type { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase, SCHEMA_TABLES, transaction } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';

const RESET_TABLES = [...SCHEMA_TABLES].reverse();

export function resetDatabase(db: DatabaseSync, now = Date.now()): void {
  transaction(db, () => {
    for (const table of RESET_TABLES) db.exec('DELETE FROM ' + table);
    if (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sqlite_sequence'").get()) {
      db.exec('DELETE FROM sqlite_sequence');
    }
  });
  seedDatabase(db, now);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const path = process.env.CICT_DB ?? resolve(root, 'data/prototipo.sqlite');
  if (!process.argv.includes('--confirmar')) {
    console.log('Detén primero el servidor. Para reiniciar los datos ficticios con una copia previa:');
    console.log('node scripts/reset.ts --confirmar');
    process.exit(0);
  }
  mkdirSync(dirname(path), { recursive: true });
  const existed = existsSync(path), db = openDatabase(path);
  try {
    if (existed) {
      const folder = resolve(root, 'data/backups'); mkdirSync(folder, { recursive: true });
      const destination = resolve(folder, 'prototipo-' + new Date().toISOString().replaceAll(':', '-') + '.sqlite');
      await backup(db, destination); console.log('Copia guardada en ' + destination);
    }
    resetDatabase(db);
    console.log('Datos ficticios reiniciados. Puedes volver a arrancar el servidor.');
  } finally { db.close(); }
}
