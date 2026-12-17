/**
 * Batería 01 — Autenticación, vigencia de contratos y sesiones
 * Requisitos cubiertos: RF-01, RF-02, RF-03, RF-30 · HU1, HU2, HU3
 * Casos: nominales, límite y de excepción.
 */
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { Auth, USER_COLUMNS } from '../src/auth.ts';
import { CictSystem } from '../src/system.ts';
import { HOUR, parseLocalDateTime } from '../src/time.ts';
import type { User } from '../src/model.ts';

const BASE = parseLocalDateTime('2026-11-24T09:00');
function fixture(t: TestContext) {
  const db = openDatabase();
  let now = BASE;
  seedDatabase(db, now);
  t.after(() => db.close());
  const auth = new Auth(db, () => now);
  const system = new CictSystem(db, () => now);
  const user = (id: number) => db.prepare('SELECT ' + USER_COLUMNS + ' FROM users WHERE id=?').get(id) as unknown as User;
  return { db, auth, system, user, setNow: (value: number) => { now = value; } };
}

test('B01 [nominal]: acceso UCO y externo normalizando correo, y alta externa operativa desde administración', t => {
  const f = fixture(t);
  const uco = f.auth.login('  UCO@UCO.ES ', 'Demo2026!');
  assert.equal(uco.user.role, 'uco');
  assert.equal(f.auth.session(uco.token).user.id, uco.user.id);

  const extId = f.system.createExternal(f.user(1), {
    name: 'Clara Méndez',
    email: 'clara@biolab.es',
    company: 'BioLab Andalucía',
    password: 'ClaveSegura2026!',
    contractStart: '2026-11-01',
    contractEnd: '2027-11-01',
  });
  const extSession = f.auth.login('clara@biolab.es', 'ClaveSegura2026!');
  assert.equal(extSession.user.id, extId);
  assert.equal(extSession.user.role, 'externo');
  assert.equal('passwordHash' in extSession.user, false);
});

test('B01 [límite]: vigencia exacta de contrato (contractEnd vs +1 ms) y caducidad exacta de sesión a 8 h', t => {
  const f = fixture(t);
  const ext = f.user(3);
  f.setNow(ext.contractEnd);
  const session = f.auth.login('externa@emailex.es', 'Demo2026!');
  assert.equal(f.auth.session(session.token).user.id, 3);

  f.setNow(ext.contractEnd + 1);
  assert.throws(() => f.auth.login('externa@emailex.es', 'Demo2026!'), /contrato no está vigente/);
  assert.throws(() => f.auth.session(session.token), /contrato no está vigente/);
  assert.equal(f.auth.session(session.token, { requireAccess: false }).user.id, 3);

  f.setNow(BASE);
  const uco = f.auth.login('uco@uco.es', 'Demo2026!');
  f.setNow(BASE + 8 * HOUR - 1);
  assert.equal(f.auth.session(uco.token).user.id, 2);
  f.setNow(BASE + 8 * HOUR);
  assert.throws(() => f.auth.session(uco.token), /Inicia sesión/);
});

test('B01 [excepción]: rechaza credenciales erróneas, cuenta vencida/desactivada, alta duplicada y permisos indebidos', t => {
  const f = fixture(t);
  assert.throws(() => f.auth.login('noexiste@uco.es', 'Demo2026!'), /no son correctos/);
  assert.throws(() => f.auth.login('uco@uco.es', 'Incorrecta!'), /no son correctos/);
  assert.throws(() => f.auth.login('caducado@emailex.es', 'Demo2026!'), /contrato no está vigente/);

  f.system.updateContract(f.user(1), 3, { contractStart: '2026-01-01', contractEnd: '2027-01-01', active: false });
  assert.throws(() => f.auth.login('externa@emailex.es', 'Demo2026!'), /desactivada/);

  assert.throws(() => f.system.createExternal(f.user(2), {
    name: 'Sin permiso', email: 'nuevo@emailex.es', company: 'Lab', password: 'ClaveSegura2026!',
    contractStart: '2026-11-01', contractEnd: '2027-11-01',
  }), /permiso/);

  assert.throws(() => f.system.createExternal(f.user(1), {
    name: 'Duplicado', email: 'uco@uco.es', company: 'Lab', password: 'ClaveSegura2026!',
    contractStart: '2026-11-01', contractEnd: '2027-11-01',
  }), /Ya existe una cuenta/);

  assert.throws(() => f.system.createExternal(f.user(1), {
    name: 'Clave corta', email: 'corta@emailex.es', company: 'Lab', password: '123',
    contractStart: '2026-11-01', contractEnd: '2027-11-01',
  }), /Contraseña/);

  assert.throws(() => f.system.updateContract(f.user(1), 4, {
    contractStart: '2026-11-01', contractEnd: '2027-11-01', active: true,
  }), /cuenta de investigación/);
});
