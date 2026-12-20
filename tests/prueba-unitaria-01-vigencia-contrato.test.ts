/**
 * Prueba unitaria 01 — Control de vigencia de contrato en Auth.login()
 * Requisitos: RF-01, RF-02 · HU1, HU2
 * Comprueba un único supuesto (contrato vencido 1 ms después de contractEnd) con un único aserto.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { Auth, USER_COLUMNS } from '../src/auth.ts';
import { parseLocalDateTime } from '../src/time.ts';
import type { User } from '../src/model.ts';

test('Prueba unitaria 01: Auth.login rechaza el acceso de un usuario externo tras vencer su contrato', t => {
  // 1. Preparación (Arrange)
  const db = openDatabase();
  t.after(() => db.close());
  let now = parseLocalDateTime('2026-11-24T09:00');
  seedDatabase(db, now);
  const auth = new Auth(db, () => now);
  const external = db.prepare('SELECT ' + USER_COLUMNS + ' FROM users WHERE id=?').get(3) as unknown as User;
  now = external.contractEnd + 1;

  // 2. Ejecución (Act) y 3. Comprobación (Assert)
  assert.throws(
    () => auth.login('externa@emailex.es', 'Demo2026!'),
    /contrato no está vigente/,
  );
});
