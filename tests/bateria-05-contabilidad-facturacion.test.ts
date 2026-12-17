/**
 * Batería 05 — Tarifas por instrumento, facturación inmutable, archivo mensual y PDF
 * Requisitos cubiertos: RF-28 · HU23, HU24
 * Casos: nominales, límite y de excepción.
 */
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { Auth } from '../src/auth.ts';
import { CictSystem } from '../src/system.ts';
import { Accounting } from '../src/accounting.ts';
import { accountingPdf } from '../src/accounting-pdf.ts';
import { HOUR, parseLocalDateTime } from '../src/time.ts';

function fixture(t: TestContext, initial = '2026-12-10T09:00') {
  const db = openDatabase();
  let now = parseLocalDateTime(initial);
  seedDatabase(db, now);
  t.after(() => db.close());
  const clock = () => now;
  const auth = new Auth(db, clock);
  const system = new CictSystem(db, clock);
  const accounting = new Accounting(db, system, clock);
  return { db, auth, system, accounting, setNow: (ts: number) => { now = ts; } };
}

test('B05 [nominal]: edición de tarifas (punto y coma), factura desglosada, PDF válido y archivo mensual con aviso', t => {
  const f = fixture(t);
  const accountant = f.auth.login('contable@uco.es', 'Demo2026!').user;

  f.accounting.updateRate(accountant, 5, '123,45');
  assert.equal(f.accounting.rates(accountant).find(r => r.instrumentId === 5)?.hourlyRateCents, 12345);

  const issued = f.accounting.createInvoice(accountant, '2026-11', 2);
  assert.equal(issued.created, true);
  assert.equal(issued.document.kind, 'factura');
  assert.match(issued.document.number, /^FAC-202611-\d{6}$/);
  assert.equal(issued.document.totalCents, 22591);

  const pdf = accountingPdf(issued.document).toString('ascii');
  assert.ok(pdf.startsWith('%PDF-1.4\n'));
  assert.ok(pdf.trimEnd().endsWith('%%EOF'));

  const archived = f.accounting.archiveReport(accountant, '2026-11');
  assert.equal(archived.kind, 'informe');
  assert.match(archived.number, /^INF-202611-\d{6}$/);
  assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM notifications WHERE title='Informe mensual disponible'").get()!.n, 2);
});

test('B05 [límite]: tarifas extremas 0 y 1000000, cierre exacto de mes e idempotencia inmutable', t => {
  const f = fixture(t, '2026-11-30T23:59');
  const admin = f.auth.login('admin@uco.es', 'Demo2026!').user;
  f.accounting.updateRate(admin, 4, '0');
  assert.equal(f.accounting.rates(admin).find(r => r.instrumentId === 4)?.hourlyRateCents, 0);
  f.accounting.updateRate(admin, 4, '1000000');
  assert.equal(f.accounting.rates(admin).find(r => r.instrumentId === 4)?.hourlyRateCents, 100_000_000);

  assert.throws(() => f.accounting.archiveReport(admin, '2026-11'), /meses ya finalizados/);
  f.setNow(parseLocalDateTime('2026-12-01T00:00'));
  const first = f.accounting.createInvoice(admin, '2026-11', 2);
  assert.equal(first.created, true);

  f.accounting.updateRate(admin, 5, '999.99');
  const second = f.accounting.createInvoice(admin, '2026-11', 2);
  assert.equal(second.created, false);
  assert.deepEqual(second.document, first.document);
});

test('B05 [excepción]: rechaza tarifas inválidas, mes abierto, cliente sin consumo o inexistente y perfiles sin permiso', t => {
  const f = fixture(t);
  const accountant = f.auth.login('contable@uco.es', 'Demo2026!').user;
  const uco = f.auth.login('uco@uco.es', 'Demo2026!').user;

  for (const invalid of ['-5', '1000000.01', '10.123', 'abc', '']) {
    assert.throws(() => f.accounting.updateRate(accountant, 4, invalid), /tarifa/);
  }
  assert.throws(() => f.accounting.createInvoice(accountant, '2026-12', 2), /meses ya finalizados/);
  assert.throws(() => f.accounting.createInvoice(accountant, '2026-11', 3), /no tiene consumo/);
  assert.throws(() => f.accounting.createInvoice(accountant, '2026-11', 999), /cliente no existe/);
  assert.throws(() => f.accounting.document(accountant, 999), /documento no existe/);

  assert.throws(() => f.accounting.overview(uco, '2026-11'), /contabilidad está reservada/);
  assert.throws(() => f.accounting.updateRate(uco, 4, '25.00'), /contabilidad está reservada/);
  assert.throws(() => f.accounting.createInvoice(uco, '2026-11', 2), /contabilidad está reservada/);

  // Comprueba que una sesión de 0 h no aparece si no se finaliza.
  const start = parseLocalDateTime('2026-11-27T10:00');
  f.db.prepare("INSERT INTO bookings(userId,instrumentId,startsAt,endsAt,status,kind,purpose,createdAt) VALUES(3,4,?,?,'confirmada','experimento','No finalizada',?)")
    .run(start, start + HOUR, start - HOUR);
  assert.throws(() => f.accounting.createInvoice(accountant, '2026-11', 3), /no tiene consumo/);
});
