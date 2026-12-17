/**
 * Batería 04 — Uso real (supervisado y autónomo), informes mensuales y detalle propio
 * Requisitos cubiertos: RF-26, RF-27 · HU16, HU22
 * Casos: nominales, límite y de excepción.
 */
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { CictSystem } from '../src/system.ts';
import { USER_COLUMNS } from '../src/auth.ts';
import { DAY, HOUR, localDateTime, parseLocalDateTime } from '../src/time.ts';
import type { User, BookingInput, Booking } from '../src/model.ts';

const BASE = parseLocalDateTime('2026-11-24T09:00');
function fixture(t: TestContext) {
  const db = openDatabase();
  let now = BASE;
  seedDatabase(db, now);
  t.after(() => db.close());
  const system = new CictSystem(db, () => now);
  const user = (id: number) => db.prepare('SELECT ' + USER_COLUMNS + ' FROM users WHERE id=?').get(id) as unknown as User;
  const booking = (id: number) => db.prepare('SELECT * FROM bookings WHERE id=?').get(id) as unknown as Booking;
  const input = (instrumentId = 4, days = 3, start = '10:00', end = '12:00', purpose = 'Motivo privado de prueba'): BookingInput => ({
    instrumentId,
    startsAt: localDateTime(BASE + days * DAY).slice(0, 10) + 'T' + start,
    endsAt: localDateTime(BASE + days * DAY).slice(0, 10) + 'T' + end,
    purpose,
  });
  return { db, system, user, booking, input, setNow: (value: number) => { now = value; } };
}

test('B04 [nominal]: uso real en equipo supervisado y autónomo, informe mensual y motivos propios aislados (HU16/HU22)', t => {
  const f = fixture(t);
  const running = f.db.prepare("SELECT id FROM bookings WHERE status='en_uso'").get() as { id: number };
  f.system.recordUsage(f.user(4), running.id, 'finish');

  const supervised = f.system.createBooking(f.user(2), f.input(1, 3, '08:00', '10:00', 'Microscopía supervisada UCO'));
  const mine = f.system.createBooking(f.user(2), f.input(4, 3, '10:00', '12:00', 'Análisis confidencial UCO'));
  const other = f.system.createBooking(f.user(3), f.input(4, 3, '12:00', '13:00', 'Fórmula secreta BioNova'));

  const ucoSnap = f.system.snapshot(f.user(2));
  assert.equal(ucoSnap.ownPurposes[mine], 'Análisis confidencial UCO');
  assert.equal(ucoSnap.ownPurposes[other], undefined);
  assert.equal('purpose' in ucoSnap.bookings.find(b => b.id === mine)!, false);
  assert.deepEqual(f.system.snapshot(f.user(7)).ownPurposes, {});

  f.setNow(f.booking(supervised).startsAt);
  const assignedTech = f.booking(supervised).technicianId!;
  f.system.recordUsage(f.user(assignedTech), supervised, 'start');
  f.setNow(f.booking(supervised).startsAt + HOUR);
  f.system.recordUsage(f.user(assignedTech), supervised, 'finish');
  assert.equal(f.booking(supervised).status, 'finalizada');

  f.setNow(f.booking(mine).startsAt);
  f.system.recordUsage(f.user(4), mine, 'start');
  f.setNow(f.booking(mine).startsAt + 1.5 * HOUR);
  f.system.recordUsage(f.user(5), mine, 'finish');
  assert.equal(f.booking(mine).status, 'finalizada');

  const row = f.system.report(f.user(6), '2026-11').find(r => r.userId === 2 && r.instrumentId === 4);
  assert.equal(row?.usageHours, 1.5);
  assert.equal(row?.cancellationHours, 0);
  assert.equal(row?.totalHours, 1.5);
});

test('B04 [límite]: fronteras de franja en inicio de uso y prorrateo exacto al cruzar cambio de mes', t => {
  const f = fixture(t);
  const id = f.system.createBooking(f.user(2), f.input(4, 3, '10:00', '11:00'));
  const start = f.booking(id).startsAt, end = f.booking(id).endsAt;

  f.setNow(start - 1);
  assert.throws(() => f.system.recordUsage(f.user(4), id, 'start'), /durante la franja/);
  f.setNow(end);
  assert.throws(() => f.system.recordUsage(f.user(4), id, 'start'), /durante la franja/);
  f.setNow(start);
  f.system.recordUsage(f.user(4), id, 'start');
  assert.throws(() => f.system.recordUsage(f.user(4), id, 'finish'), /anterior al momento actual/);

  const crossStart = parseLocalDateTime('2026-10-31T23:30');
  const crossEnd = parseLocalDateTime('2026-11-01T00:30');
  f.db.prepare("INSERT INTO bookings(userId,instrumentId,technicianId,startsAt,endsAt,status,kind,purpose,actualStart,actualEnd,createdAt) VALUES(3,4,NULL,?,?,'finalizada','experimento','Cruce de mes',?,?,?)")
    .run(crossStart - HOUR, crossStart, crossStart, crossEnd, BASE);
  assert.equal(f.system.report(f.user(6), '2026-10').find(r => r.userId === 3 && r.instrumentId === 4)?.usageHours, 0.5);
  assert.equal(f.system.report(f.user(6), '2026-11').find(r => r.userId === 3 && r.instrumentId === 4)?.usageHours, 0.5);
});

test('B04 [excepción]: técnico no asignado, equipo averiado, acción desconocida y permisos/formato de informes', t => {
  const f = fixture(t);
  const running = f.db.prepare("SELECT id FROM bookings WHERE status='en_uso'").get() as { id: number };
  f.system.recordUsage(f.user(4), running.id, 'finish');

  const supervised = f.system.createBooking(f.user(2), f.input(1, 3, '10:00', '12:00'));
  f.setNow(f.booking(supervised).startsAt);
  assert.throws(() => f.system.recordUsage(f.user(5), supervised, 'start'), /no está asignada/);
  assert.throws(() => f.system.recordUsage(f.user(2), supervised, 'start'), /permiso/);
  assert.throws(() => f.system.recordUsage(f.user(4), supervised, 'pause'), /desconocida/);

  f.system.createIncident(f.user(4), 1, 'Fallo eléctrico justo antes del inicio.');
  assert.throws(() => f.system.recordUsage(f.user(4), supervised, 'start'), /averiado/);

  assert.throws(() => f.system.report(f.user(2), '2026-11'), /permiso/);
  assert.throws(() => f.system.report(f.user(6), '2026-13'), /mes válido/);
});
