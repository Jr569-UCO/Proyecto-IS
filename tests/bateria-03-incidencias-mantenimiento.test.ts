/**
 * Batería 03 — Incidencias por avería, preferencias de avisos y mantenimiento
 * Requisitos cubiertos: RF-19..RF-25 · HU17, HU18, HU19, HU20, HU21
 * Casos: nominales, límite y de excepción.
 */
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { CictSystem } from '../src/system.ts';
import { USER_COLUMNS } from '../src/auth.ts';
import { createApplication } from '../src/server.ts';
import { DAY, localDateTime, parseLocalDateTime } from '../src/time.ts';
import type { User, BookingInput } from '../src/model.ts';

const BASE = parseLocalDateTime('2026-11-24T09:00');
function fixture(t: TestContext) {
  const db = openDatabase();
  let now = BASE;
  seedDatabase(db, now);
  t.after(() => db.close());
  const system = new CictSystem(db, () => now);
  const user = (id: number) => db.prepare('SELECT ' + USER_COLUMNS + ' FROM users WHERE id=?').get(id) as unknown as User;
  const input = (instrumentId = 4, days = 3, start = '10:00', end = '12:00'): BookingInput => ({
    instrumentId,
    startsAt: localDateTime(BASE + days * DAY).slice(0, 10) + 'T' + start,
    endsAt: localDateTime(BASE + days * DAY).slice(0, 10) + 'T' + end,
    purpose: 'Ensayo para verificar incidencias y mantenimiento',
  });
  return { db, system, user, input, setNow: (value: number) => { now = value; } };
}

test('B03 [nominal]: registrar incidencia bloquea el equipo, avisa al CICT (HU17) y a usuarios afectados; mantenimiento permitido sobre averiado (HU21)', t => {
  const f = fixture(t);
  f.system.createIncident(f.user(2), 4, 'La pantalla de la balanza analítica no enciende.');
  assert.throws(() => f.system.createBooking(f.user(3), f.input(4, 6)), /averiado/);
  for (const staffId of [1, 4, 5]) {
    const notices = f.system.snapshot(f.user(staffId)).notifications.filter(n => n.title === 'Nueva incidencia registrada en el CICT');
    assert.equal(notices.length, 1);
    assert.match(notices[0].message, /Balanza analítica.*BAL-004.*Sala 03/);
  }
  assert.equal(f.system.snapshot(f.user(2)).notifications.some(n => n.title === 'Nueva incidencia registrada en el CICT'), false);

  const maint = f.system.createBooking(f.user(4), { ...f.input(4, 6), kind: 'mantenimiento' });
  assert.ok(maint > 0);
  assert.throws(() => f.system.createBooking(f.user(2), f.input(4, 7)), /averiado/);
});

test('B03 [nominal]: preferencia HU19 permite desactivar y reactivar avisos de avería y reparación', t => {
  const f = fixture(t);
  assert.equal(f.user(2).statusAlertsEnabled, 1);
  f.system.setInstrumentStatusAlerts(f.user(2), false);
  assert.equal(f.user(2).statusAlertsEnabled, 0);

  const incidentId = f.system.createIncident(f.user(4), 1, 'Fallo de vacío en el microscopio electrónico.');
  assert.equal(f.system.snapshot(f.user(2)).notifications.some(n => n.title === 'Una avería afecta a tu reserva'), false);
  assert.equal(f.system.snapshot(f.user(3)).notifications.some(n => n.title === 'Una avería afecta a tu reserva'), true);

  f.system.resolveIncident(f.user(4), incidentId, 'Bomba de vacío reparada y calibrada correctamente.');
  assert.equal(f.system.snapshot(f.user(2)).notifications.some(n => n.title === 'Instrumento reparado'), false);
  assert.equal(f.system.snapshot(f.user(3)).notifications.some(n => n.title === 'Instrumento reparado'), true);

  f.system.setInstrumentStatusAlerts(f.user(2), true);
  assert.equal(f.user(2).statusAlertsEnabled, 1);
  f.system.createIncident(f.user(4), 1, 'Segunda anomalía tras reactivar las alertas.');
  assert.equal(f.system.snapshot(f.user(2)).notifications.some(n => n.title === 'Una avería afecta a tu reserva'), true);
});

test('B03 [límite]: técnico no se auto-notifica al abrir avería y dos averías exigen resolver ambas para liberar el equipo', t => {
  const f = fixture(t);
  const first = f.system.createIncident(f.user(4), 4, 'Fallo de calibración detectado durante revisión rutinaria.');
  assert.equal(f.system.snapshot(f.user(4)).notifications.some(n => n.title === 'Nueva incidencia registrada en el CICT'), false);
  for (const otherStaff of [1, 5]) {
    assert.equal(f.system.snapshot(f.user(otherStaff)).notifications.filter(n => n.title === 'Nueva incidencia registrada en el CICT').length, 1);
  }
  const second = f.system.createIncident(f.user(2), 4, 'Fallo adicional en el cable de alimentación.');
  f.system.resolveIncident(f.user(4), first, 'Calibración corregida con pesas patrón.');
  assert.throws(() => f.system.createBooking(f.user(2), f.input(4, 6)), /averiado/);
  f.system.resolveIncident(f.user(4), second, 'Cable sustituido y prueba eléctrica superada.');
  assert.ok(f.system.createBooking(f.user(2), f.input(4, 6)) > 0);
});

test('B03 [excepción]: rechaza permisos indebidos, incidencia ya cerrada, mantenimiento en conflicto y preferencia inválida', async t => {
  const f = fixture(t);
  assert.throws(() => f.system.setInstrumentStatusAlerts(f.user(2), 'no' as unknown as boolean), /activar o desactivar/);
  assert.throws(() => f.system.resolveIncident(f.user(2), 1, 'Intento no autorizado de cierre.'), /permiso/);
  assert.throws(() => f.system.createBooking(f.user(2), { ...f.input(4, 6), kind: 'mantenimiento' }), /permiso/);
  assert.throws(() => f.system.createBooking(f.user(4), { ...f.input(1, 1, '09:00', '11:00'), kind: 'mantenimiento' }), /citas se conservan/);
  assert.throws(() => f.system.createIncident(f.user(2), 4, 'Corta'), /Descripción/);

  f.system.resolveIncident(f.user(4), 1, 'Rotor equilibrado y revisado en banco de pruebas.');
  assert.throws(() => f.system.resolveIncident(f.user(4), 1, 'Segundo cierre inválido.'), /ya está resuelta/);

  const app = createApplication({ databasePath: ':memory:', now: () => BASE });
  await new Promise<void>(done => app.server.listen(0, '127.0.0.1', done));
  t.after(() => new Promise<void>(done => app.server.close(() => done())));
  const base = 'http://127.0.0.1:' + (app.server.address() as { port: number }).port;
  const login = await fetch(base + '/api/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'uco@uco.es', password: 'Demo2026!' }),
  });
  const cookie = login.headers.get('set-cookie')!.split(';')[0];
  const { csrf } = await login.json();
  const ok = await fetch(base + '/api/notifications/preferences', {
    method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ statusAlertsEnabled: false }),
  });
  assert.equal(ok.status, 200);
  const bad = await fetch(base + '/api/notifications/preferences', {
    method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ statusAlertsEnabled: 'invalid' }),
  });
  assert.equal(bad.status, 400);
});
