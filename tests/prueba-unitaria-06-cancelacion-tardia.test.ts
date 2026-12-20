/**
 * Prueba unitaria 06 — Penalización por cancelación tardía en CictSystem.cancelBooking()
 * Requisitos: RF-16, RF-17 · HU15, HU25
 * Comprueba un único supuesto (cancelar con menos de 24 h factura y suspende 24 h) con un único aserto.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { CictSystem } from '../src/system.ts';
import { USER_COLUMNS } from '../src/auth.ts';
import { DAY, parseLocalDateTime } from '../src/time.ts';
import type { Booking, User } from '../src/model.ts';

test('Prueba unitaria 06: CictSystem.cancelBooking con menos de 24 h factura la reserva y suspende 24 h', t => {
  // 1. Preparación (Arrange)
  const db = openDatabase();
  t.after(() => db.close());
  let now = parseLocalDateTime('2026-11-24T09:00');
  seedDatabase(db, now);
  const system = new CictSystem(db, () => now);
  const external = db.prepare('SELECT ' + USER_COLUMNS + ' FROM users WHERE id=?').get(3) as unknown as User;
  const bookingId = system.createBooking(external, {
    instrumentId: 4,
    startsAt: '2026-11-27T10:00',
    endsAt: '2026-11-27T11:00',
    purpose: 'Reserva para probar cancelación tardía',
  });
  const startsAt = (db.prepare('SELECT * FROM bookings WHERE id=?').get(bookingId) as unknown as Booking).startsAt;
  now = startsAt - DAY + 1;

  // 2. Ejecución (Act)
  const result = system.cancelBooking(external, bookingId);

  // 3. Comprobación (Assert)
  assert.deepEqual(result, { billable: true, suspendedUntil: startsAt + 1 });
});
