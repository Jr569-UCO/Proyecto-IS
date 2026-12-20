/**
 * Prueba unitaria 03 — Bloqueo de instrumento averiado en CictSystem.createIncident()
 * Requisitos: RF-19, RF-20 · HU17, HU18
 * Comprueba un único supuesto (una avería abierta bloquea nuevas reservas de experimento) con un único aserto.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { CictSystem } from '../src/system.ts';
import { USER_COLUMNS } from '../src/auth.ts';
import { DAY, localDateTime, parseLocalDateTime } from '../src/time.ts';
import type { User } from '../src/model.ts';

test('Prueba unitaria 03: CictSystem.createIncident bloquea el instrumento frente a nuevas reservas de experimento', t => {
  // 1. Preparación (Arrange)
  const db = openDatabase();
  t.after(() => db.close());
  const now = parseLocalDateTime('2026-11-24T09:00');
  seedDatabase(db, now);
  const system = new CictSystem(db, () => now);
  const uco = db.prepare('SELECT ' + USER_COLUMNS + ' FROM users WHERE id=?').get(2) as unknown as User;
  const external = db.prepare('SELECT ' + USER_COLUMNS + ' FROM users WHERE id=?').get(3) as unknown as User;
  const day = localDateTime(now + 6 * DAY).slice(0, 10);

  // 2. Ejecución (Act)
  system.createIncident(uco, 4, 'La pantalla de la balanza analítica no enciende.');

  // 3. Comprobación (Assert)
  assert.throws(
    () => system.createBooking(external, {
      instrumentId: 4,
      startsAt: day + 'T10:00',
      endsAt: day + 'T12:00',
      purpose: 'Reserva de prueba sobre equipo averiado',
    }),
    /averiado/,
  );
});
