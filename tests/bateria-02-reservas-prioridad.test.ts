/**
 * Batería 02 — Disponibilidad, reservas, asignación técnica y prioridad UCO
 * Requisitos cubiertos: RF-04..RF-15, RF-18 · HU4..HU14
 * Casos: nominales, límite y de excepción.
 */
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { CictSystem } from '../src/system.ts';
import { USER_COLUMNS } from '../src/auth.ts';
import { DAY, localDateTime, parseLocalDateTime } from '../src/time.ts';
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
  const input = (instrumentId = 4, days = 10, start = '10:00', end = '12:00'): BookingInput => ({
    instrumentId,
    startsAt: localDateTime(BASE + days * DAY).slice(0, 10) + 'T' + start,
    endsAt: localDateTime(BASE + days * DAY).slice(0, 10) + 'T' + end,
    purpose: 'Experimento de prueba para reservas y prioridad UCO',
  });
  return { db, system, user, booking, input, setNow: (value: number) => { now = value; } };
}

test('B02 [nominal]: asignación automática de técnico, sala compartida (RF-18), disponibilidad sin motivo y prioridad UCO con aviso', t => {
  const f = fixture(t);
  // Sala 02 compartida simultáneamente por dos usuarios con instrumentos distintos (ESP-002 y CRO-003).
  const firstRoom2 = f.system.createBooking(f.user(2), f.input(2, 6, '09:00', '11:00'));
  const secondRoom2 = f.system.createBooking(f.user(3), f.input(3, 6, '09:00', '11:00'));
  assert.ok(f.booking(firstRoom2).technicianId !== null);
  assert.ok(f.booking(secondRoom2).technicianId !== null);
  assert.notEqual(f.booking(firstRoom2).technicianId, f.booking(secondRoom2).technicianId);

  const autonomous = f.system.createBooking(f.user(3), f.input(4, 6, '09:00', '11:00'));
  assert.equal(f.booking(autonomous).technicianId, null);

  // Consultar disponibilidad funciona incluso con motivo vacío.
  assert.equal(f.system.availability(f.user(2), { ...f.input(4, 6, '12:00', '13:00'), purpose: '' }).available, true);

  const ucoState = f.system.snapshot(f.user(2));
  const externalFar = ucoState.bookings.find(b => b.id === 4);
  assert.equal(externalFar?.displaceableByUco, true);
  assert.equal('ownerRole' in (externalFar as unknown as Record<string, unknown>), false);

  const displaced = f.system.createBooking(f.user(2), f.input(1, 10, '10:00', '12:00'));
  assert.ok(displaced > 0);
  assert.equal(f.booking(4).status, 'desplazada');
  const notices = f.system.snapshot(f.user(3)).notifications.filter(n => n.title === 'Reserva desplazada por prioridad UCO');
  assert.equal(notices.length, 1);
});

test('B02 [límite]: horario extremo 08:00-20:00, franjas contiguas y frontera exacta de 7 días en prioridad UCO', t => {
  const f = fixture(t);
  assert.ok(f.system.createBooking(f.user(2), f.input(4, 3, '08:00', '20:00')) > 0);
  assert.ok(f.system.createBooking(f.user(2), f.input(4, 6, '10:00', '11:00')) > 0);
  assert.ok(f.system.createBooking(f.user(3), f.input(4, 6, '11:00', '12:00')) > 0);

  const start = f.booking(4).startsAt;
  f.setNow(start - 7 * DAY - 1);
  assert.equal(f.system.snapshot(f.user(2)).bookings.find(b => b.id === 4)?.displaceableByUco, true);
  assert.equal(f.system.availability(f.user(2), f.input(1, 10, '10:00', '12:00')).displacedCount, 1);

  f.setNow(start - 7 * DAY);
  assert.equal(f.system.snapshot(f.user(2)).bookings.find(b => b.id === 4)?.displaceableByUco, false);
  assert.throws(() => f.system.createBooking(f.user(2), f.input(1, 10, '10:00', '12:00')), /protegida/);
  assert.equal(f.booking(4).status, 'confirmada');

  // Si el instrumento se avería, una reserva externa a >7 días deja de marcarse desplazable.
  f.setNow(BASE);
  f.system.createIncident(f.user(4), 1, 'Avería sobre equipo con reserva externa futura.');
  assert.equal(f.system.snapshot(f.user(2)).bookings.find(b => b.id === 4)?.displaceableByUco, false);
});

test('B02 [privacidad]: ningún perfil distinto de UCO recibe displaceableByUco en true', t => {
  const f = fixture(t);
  for (const id of [1, 3, 4, 5, 6, 7]) {
    const state = f.system.snapshot(f.user(id));
    assert.ok(state.bookings.every(b => b.displaceableByUco === false));
  }
});

test('B02 [excepción]: rechaza fines de semana, minutos, horario nocturno, sin técnicos, solapamiento UCO y rol consulta', t => {
  const f = fixture(t);
  assert.throws(() => f.system.createBooking(f.user(2), {
    instrumentId: 4, startsAt: '2026-11-28T10:00', endsAt: '2026-11-28T11:00', purpose: 'Sábado no laborable',
  }), /lunes a viernes/);
  assert.throws(() => f.system.createBooking(f.user(2), f.input(4, 6, '09:30', '10:30')), /horas enteras/);
  assert.throws(() => f.system.createBooking(f.user(2), f.input(4, 6, '07:00', '09:00')), /horario permitido/);
  assert.throws(() => f.system.createBooking(f.user(7), f.input(4, 6, '10:00', '11:00')), /permiso/);

  f.system.createBooking(f.user(2), f.input(1, 6, '10:00', '12:00'));
  f.system.createBooking(f.user(2), f.input(2, 6, '10:00', '12:00'));
  assert.throws(() => f.system.createBooking(f.user(2), f.input(3, 6, '10:00', '12:00')), /técnico disponible/);
  assert.throws(() => f.system.createBooking(f.user(2), f.input(1, 6, '11:00', '13:00')), /ocupada/);
});
