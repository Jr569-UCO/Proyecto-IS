/**
 * Prueba unitaria 02 — Prioridad UCO sobre reservas externas en CictSystem.createBooking()
 * Requisitos: RF-12, RF-13 · HU9, HU11
 * Comprueba un único supuesto (desplazamiento de reserva externa a más de 7 días) con un único aserto.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { CictSystem } from '../src/system.ts';
import { USER_COLUMNS } from '../src/auth.ts';
import { DAY, localDateTime, parseLocalDateTime } from '../src/time.ts';
import type { Booking, User } from '../src/model.ts';

test('Prueba unitaria 02: CictSystem.createBooking desplaza una reserva externa a más de 7 días ante una reserva UCO', t => {
  // 1. Preparación (Arrange)
  const db = openDatabase();
  t.after(() => db.close());
  const now = parseLocalDateTime('2026-11-24T09:00');
  seedDatabase(db, now);
  const system = new CictSystem(db, () => now);
  const uco = db.prepare('SELECT ' + USER_COLUMNS + ' FROM users WHERE id=?').get(2) as unknown as User;
  const day = localDateTime(now + 10 * DAY).slice(0, 10);

  // 2. Ejecución (Act)
  system.createBooking(uco, {
    instrumentId: 1,
    startsAt: day + 'T10:00',
    endsAt: day + 'T12:00',
    purpose: 'Experimento prioritario UCO',
  });

  // 3. Comprobación (Assert)
  const displaced = db.prepare('SELECT * FROM bookings WHERE id=?').get(4) as unknown as Booking;
  assert.equal(displaced.status, 'desplazada');
});
