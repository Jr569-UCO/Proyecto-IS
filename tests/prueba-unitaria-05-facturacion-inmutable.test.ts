/**
 * Prueba unitaria 05 — Facturación mensual inmutable en Accounting.createInvoice()
 * Requisitos: RF-28 · HU23
 * Comprueba un único supuesto (una factura emitida conserva su importe original aunque cambie la tarifa) con un único aserto.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { Auth } from '../src/auth.ts';
import { CictSystem } from '../src/system.ts';
import { Accounting } from '../src/accounting.ts';
import { parseLocalDateTime } from '../src/time.ts';

test('Prueba unitaria 05: Accounting.createInvoice conserva los importes emitidos tras cambiar la tarifa posterior', t => {
  // 1. Preparación (Arrange)
  const db = openDatabase();
  t.after(() => db.close());
  const now = parseLocalDateTime('2026-12-01T00:00');
  seedDatabase(db, now);
  const clock = () => now;
  const admin = new Auth(db, clock).login('admin@uco.es', 'Demo2026!').user;
  const accounting = new Accounting(db, new CictSystem(db, clock), clock);
  const firstInvoice = accounting.createInvoice(admin, '2026-11', 2);
  accounting.updateRate(admin, 5, '999.99');

  // 2. Ejecución (Act)
  const repeatedInvoice = accounting.createInvoice(admin, '2026-11', 2);

  // 3. Comprobación (Assert)
  assert.deepEqual(repeatedInvoice.document, firstInvoice.document);
});
