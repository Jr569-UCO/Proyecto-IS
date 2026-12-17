/**
 * Batería 06 — Cancelaciones, suspensión de 24 h y contacto con el CICT
 * Requisitos cubiertos: RF-16, RF-17, RF-29 · HU15, HU25, HU26
 * Casos: nominales, límite y de excepción.
 */
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { CictSystem } from '../src/system.ts';
import { Auth, USER_COLUMNS } from '../src/auth.ts';
import { createApplication } from '../src/server.ts';
import { DAY, parseLocalDateTime } from '../src/time.ts';
import type { User, BookingInput, Booking } from '../src/model.ts';

const BASE = parseLocalDateTime('2026-11-24T09:00');
function fixture(t: TestContext) {
  const db = openDatabase();
  let now = BASE;
  seedDatabase(db, now);
  t.after(() => db.close());
  const auth = new Auth(db, () => now);
  const system = new CictSystem(db, () => now);
  const user = (id: number) => db.prepare('SELECT ' + USER_COLUMNS + ' FROM users WHERE id=?').get(id) as unknown as User;
  const booking = (id: number) => db.prepare('SELECT * FROM bookings WHERE id=?').get(id) as unknown as Booking;
  const slot = (instrumentId = 4, day = '2026-11-27', start = '10:00', end = '12:00'): BookingInput => ({
    instrumentId, startsAt: day + 'T' + start, endsAt: day + 'T' + end, purpose: 'Reserva para pruebas de cancelación',
  });
  return { db, auth, system, user, booking, slot, setNow: (value: number) => { now = value; } };
}

test('B06 [nominal]: cancelación gratuita libera franja, cancelación tardía factura y suspende 24 h, y contacto notifica a administración (HU25/HU26)', t => {
  const f = fixture(t);
  const freeId = f.system.createBooking(f.user(2), f.slot(4, '2026-11-27', '10:00', '11:00'));
  const freeResult = f.system.cancelBooking(f.user(2), freeId);
  assert.deepEqual(freeResult, { billable: false, suspendedUntil: null });
  assert.equal(f.system.availability(f.user(3), f.slot(4, '2026-11-27', '10:00', '11:00')).available, true);

  const lateId = f.system.createBooking(f.user(3), f.slot(4, '2026-11-27', '10:00', '11:00'));
  f.setNow(f.booking(lateId).startsAt - DAY + 1);
  const lateResult = f.system.cancelBooking(f.user(3), lateId);
  assert.equal(lateResult.billable, true);
  assert.equal(lateResult.suspendedUntil, f.booking(lateId).startsAt + 1);
  assert.throws(() => f.auth.login('externa@emailex.es', 'Demo2026!'), /Cuenta suspendida/);

  const contactId = f.system.sendContactMessage(f.user(7), {
    subject: 'Duda sobre calibración',
    message: 'Necesitamos confirmar el horario disponible para calibrar muestras la próxima semana.',
  });
  assert.ok(contactId > 0);
  const adminNotices = f.system.snapshot(f.user(1)).notifications.filter(n => n.title === 'Consulta de contacto · Duda sobre calibración');
  assert.equal(adminNotices.length, 1);
  assert.match(adminNotices[0].message, /consulta@uco\.es/);
  assert.match(adminNotices[0].message, /24 horas laborables/);
});

test('B06 [límite]: frontera exacta de 24 h en cancelación y reactivación, mantenimiento exento y límites/atomicidad en contacto', t => {
  const f = fixture(t);
  const id = f.system.createBooking(f.user(2), f.slot(4, '2026-11-27', '10:00', '11:00'));
  f.setNow(f.booking(id).startsAt - DAY);
  assert.deepEqual(f.system.cancelBooking(f.user(2), id), { billable: false, suspendedUntil: null });

  const late = f.system.createBooking(f.user(2), f.slot(4, '2026-11-27', '10:00', '11:00'));
  const maint = f.system.createBooking(f.user(4), { ...f.slot(4, '2026-11-27', '12:00', '13:00'), kind: 'mantenimiento' });
  f.setNow(f.booking(late).startsAt - DAY + 1);
  const res = f.system.cancelBooking(f.user(1), late);
  assert.equal(res.billable, true);
  assert.equal(f.user(1).suspendedUntil, 0);
  assert.equal(f.user(2).suspendedUntil, res.suspendedUntil);
  assert.deepEqual(f.system.cancelBooking(f.user(4), maint), { billable: false, suspendedUntil: null });

  f.setNow(res.suspendedUntil! - 1);
  assert.throws(() => f.auth.login('uco@uco.es', 'Demo2026!'), /Cuenta suspendida/);
  f.setNow(res.suspendedUntil!);
  assert.equal(f.auth.login('uco@uco.es', 'Demo2026!').user.id, 2);

  assert.ok(f.system.sendContactMessage(f.user(2), { subject: 'ABC', message: '1234567890' }) > 0);
  assert.ok(f.system.sendContactMessage(f.user(3), { subject: 'A'.repeat(120), message: 'B'.repeat(1500) }) > 0);
  const before = Number(f.db.prepare('SELECT COUNT(*) AS n FROM contact_messages').get()!.n);
  f.db.exec("CREATE TRIGGER fallo_contacto BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT,'fallo simulado'); END");
  assert.throws(() => f.system.sendContactMessage(f.user(2), {
    subject: 'Consulta atómica',
    message: 'Esta consulta no debe persistir si falla el envío del aviso.',
  }), /fallo simulado/);
  assert.equal(Number(f.db.prepare('SELECT COUNT(*) AS n FROM contact_messages').get()!.n), before);
});

test('B06 [excepción]: cancelar reserva ajena o ya iniciada, contacto inválido y endpoint HTTP POST /api/contact', async t => {
  const f = fixture(t);
  const id = f.system.createBooking(f.user(2), f.slot(4, '2026-11-27', '10:00', '11:00'));
  assert.throws(() => f.system.cancelBooking(f.user(3), id), /propias reservas/);
  f.setNow(f.booking(id).startsAt);
  assert.throws(() => f.system.cancelBooking(f.user(2), id), /aún no han comenzado/);

  assert.throws(() => f.system.sendContactMessage(f.user(2), { subject: 'Hi', message: 'Mensaje suficientemente largo.' }), /Asunto/);
  assert.throws(() => f.system.sendContactMessage(f.user(2), { subject: 'Asunto válido', message: 'Corto' }), /Mensaje/);
  assert.throws(() => f.system.sendContactMessage(f.user(8), { subject: 'Asunto válido', message: 'Intento con contrato caducado.' }), /contrato no está vigente/);

  const app = createApplication({ databasePath: ':memory:', now: () => BASE });
  await new Promise<void>(done => app.server.listen(0, '127.0.0.1', done));
  t.after(() => new Promise<void>(done => app.server.close(() => done())));
  const base = 'http://127.0.0.1:' + (app.server.address() as { port: number }).port;
  const login = await fetch(base + '/api/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'externa@emailex.es', password: 'Demo2026!' }),
  });
  const cookie = login.headers.get('set-cookie')!.split(';')[0];
  const { csrf } = await login.json();
  const created = await fetch(base + '/api/contact', {
    method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ subject: 'Consulta HTTP', message: 'Comprobando el envío de mensajes al CICT.' }),
  });
  assert.equal(created.status, 201);
  const bad = await fetch(base + '/api/contact', {
    method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ subject: 'No', message: 'Corto' }),
  });
  assert.equal(bad.status, 400);
});
