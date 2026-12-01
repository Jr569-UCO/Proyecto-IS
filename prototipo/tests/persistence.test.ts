import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { CictSystem } from '../src/system.ts';
import { Auth } from '../src/auth.ts';
import { parseLocalDateTime } from '../src/time.ts';

test('Persistencia: reserva y sesión sobreviven al cierre y reapertura de SQLite', t => {
  const folder=mkdtempSync(join(tmpdir(),'sg-cict-test-')), path=join(folder,'demo.sqlite');
  t.after(() => rmSync(folder,{recursive:true,force:true}));
  const now=()=>parseLocalDateTime('2026-11-24T09:00');
  const first=openDatabase(path); seedDatabase(first,now());
  const auth=new Auth(first,now), session=auth.login('uco@uco.es','Demo2026!');
  const id=new CictSystem(first,now).createBooking(session.user,{instrumentId:4,startsAt:'2026-11-29T10:00',endsAt:'2026-11-29T11:00',purpose:'Comprobación de persistencia entre arranques'});
  first.close();
  const second=openDatabase(path);
  try {
    seedDatabase(second,now());
    assert.equal(second.prepare('SELECT COUNT(*) AS n FROM users').get()!.n,8);
    assert.equal(new Auth(second,now).session(session.token).user.id,2);
    assert.equal(second.prepare('SELECT purpose FROM bookings WHERE id=?').get(id)!.purpose,'Comprobación de persistencia entre arranques');
    assert.equal(new CictSystem(second,now).snapshot(session.user).bookings.find(b=>b.id===id)?.own,true);
  } finally { second.close(); }
});

test('Correos: una base anterior conserva cuentas, reservas y sesiones al actualizar los dominios', t => {
  const folder=mkdtempSync(join(tmpdir(),'sg-cict-emails-')), path=join(folder,'legacy.sqlite');
  t.after(() => rmSync(folder,{recursive:true,force:true}));
  const now=()=>parseLocalDateTime('2026-11-24T09:00');
  const first=openDatabase(path); seedDatabase(first,now());
  first.prepare("UPDATE users SET email=substr(email,1,instr(email,'@')) || 'demo.local'").run();
  const session=new Auth(first,now).login('uco@demo.local','Demo2026!');
  const users=first.prepare('SELECT id,name,role,company,passwordHash,contractStart,contractEnd,active FROM users ORDER BY id').all();
  const bookings=first.prepare('SELECT * FROM bookings ORDER BY id').all();
  const sessions=first.prepare('SELECT * FROM sessions ORDER BY userId').all();
  first.close();
  const second=openDatabase(path);
  try {
    seedDatabase(second,now()); seedDatabase(second,now());
    assert.deepEqual(second.prepare('SELECT email FROM users ORDER BY id').all().map(row=>row.email),[
      'admin@uco.es','uco@uco.es','externa@emailex.es','tecnico@uco.es',
      'tecnico2@uco.es','contable@uco.es','consulta@uco.es','caducado@emailex.es',
    ]);
    assert.deepEqual(second.prepare('SELECT id,name,role,company,passwordHash,contractStart,contractEnd,active FROM users ORDER BY id').all(),users);
    assert.deepEqual(second.prepare('SELECT * FROM bookings ORDER BY id').all(),bookings);
    assert.deepEqual(second.prepare('SELECT * FROM sessions ORDER BY userId').all(),sessions);
    const auth=new Auth(second,now);
    assert.equal(auth.session(session.token).user.email,'uco@uco.es');
    assert.equal(auth.login(' UCO@UCO.ES ','Demo2026!').user.id,2);
    assert.equal(auth.login('externa@emailex.es','Demo2026!').user.role,'externo');
    assert.throws(()=>auth.login('uco@demo.local','Demo2026!'),/no son correctos/);
  } finally { second.close(); }
});

test('Correos: un correo de destino ocupado revierte la actualización sin modificar cuentas', t => {
  const db=openDatabase(); t.after(()=>db.close());
  const now=()=>parseLocalDateTime('2026-11-24T09:00');
  seedDatabase(db,now());
  const admin=new Auth(db,now).login('admin@uco.es','Demo2026!').user;
  db.prepare("UPDATE users SET email=substr(email,1,instr(email,'@')) || 'demo.local'").run();
  new CictSystem(db,now).createExternal(admin,{name:'Otra persona',email:'externa@emailex.es',company:'Otro laboratorio',password:'OtraClaveLarga2026!',contractStart:'2026-11-01',contractEnd:'2027-11-01'});
  const users=db.prepare('SELECT * FROM users ORDER BY id').all();
  assert.throws(()=>seedDatabase(db,now()),/UNIQUE constraint failed/);
  assert.deepEqual(db.prepare('SELECT * FROM users ORDER BY id').all(),users);
});
