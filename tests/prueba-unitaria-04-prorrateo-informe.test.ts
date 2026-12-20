/**
 * Prueba unitaria 04 — Prorrateo mensual de horas reales en CictSystem.report()
 * Requisitos: RF-26, RF-27 · HU22
 * Comprueba un único supuesto (imputación exacta de la fracción de octubre al cruzar de mes) con un único aserto.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { CictSystem } from '../src/system.ts';
import { USER_COLUMNS } from '../src/auth.ts';
import { HOUR, parseLocalDateTime } from '../src/time.ts';
import type { User } from '../src/model.ts';

test('Prueba unitaria 04: CictSystem.report prorratea correctamente las horas de uso real que cruzan de mes', t => {
  // 1. Preparación (Arrange)
  const db = openDatabase();
  t.after(() => db.close());
  const now = parseLocalDateTime('2026-11-24T09:00');
  seedDatabase(db, now);
  const system = new CictSystem(db, () => now);
  const accountant = db.prepare('SELECT ' + USER_COLUMNS + ' FROM users WHERE id=?').get(6) as unknown as User;
  const crossStart = parseLocalDateTime('2026-10-31T23:30');
  const crossEnd = parseLocalDateTime('2026-11-01T00:30');
  db.prepare(
    "INSERT INTO bookings(userId,instrumentId,technicianId,startsAt,endsAt,status,kind,purpose,actualStart,actualEnd,createdAt) VALUES(3,4,NULL,?,?,'finalizada','experimento','Cruce de mes',?,?,?)",
  ).run(crossStart - HOUR, crossStart, crossStart, crossEnd, now);

  // 2. Ejecución (Act)
  const octoberRow = system.report(accountant, '2026-10').find(r => r.userId === 3 && r.instrumentId === 4);

  // 3. Comprobación (Assert)
  assert.equal(octoberRow?.usageHours, 0.5);
});
