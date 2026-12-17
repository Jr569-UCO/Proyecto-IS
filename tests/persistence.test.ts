import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { CictSystem } from '../src/system.ts';
import { Auth } from '../src/auth.ts';
import { Accounting } from '../src/accounting.ts';
import { DAY, localDateTime, parseLocalDateTime } from '../src/time.ts';
import { resetDatabase } from '../scripts/reset.ts';

for (const date of ['2026-12-06T10:00', '2026-07-05T10:00']) {
  test('Contratos de ejemplo: permiten reservar el último día completo en Madrid desde ' + date, t => {
    const db=openDatabase(); t.after(()=>db.close());
    const seededAt=parseLocalDateTime(date);
    let current=seededAt;
    const now=()=>current;
    seedDatabase(db,seededAt);
    const auth=new Auth(db,now), user=auth.login('externa@emailex.es','Demo2026!').user;
    const firstDate=localDateTime(seededAt-365*DAY).slice(0,10);
    const lastDate=localDateTime(seededAt+365*DAY).slice(0,10);
    const end=parseLocalDateTime(lastDate+'T23:59')+59_999;
    const system=new CictSystem(db,now);
    const booking={instrumentId:4,startsAt:lastDate+'T19:00',endsAt:lastDate+'T20:00',purpose:'Reserva al terminar el contrato de ejemplo'};
    assert.equal(system.availability(user,booking).available,true);
    assert.ok(system.createBooking(user,booking)>0);
    assert.equal(user.contractStart,parseLocalDateTime(firstDate+'T00:00'));
    assert.equal(user.contractEnd,end);
    const nextDate=localDateTime(end+1).slice(0,10);
    assert.throws(()=>system.availability(user,{...booking,startsAt:nextDate+'T08:00',endsAt:nextDate+'T09:00'}),/vigencia/);
    current=end;
    assert.equal(auth.login('externa@emailex.es','Demo2026!').user.id,user.id);
    current=end+1;
    assert.throws(()=>auth.login('externa@emailex.es','Demo2026!'),/no está vigente/);
    current=seededAt;
    assert.throws(()=>auth.login('caducado@emailex.es','Demo2026!'),/no está vigente/);
  });
}

test('Contratos de ejemplo: una base antigua normaliza solo las fechas originales y conserva las sesiones', t => {
  const folder=mkdtempSync(join(tmpdir(),'sg-cict-contracts-')), path=join(folder,'legacy.sqlite');
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const seededAt=parseLocalDateTime('2026-12-05T10:00'), now=()=>seededAt;
  const first=openDatabase(path); seedDatabase(first,seededAt);
  first.prepare('UPDATE users SET contractStart=?,contractEnd=CASE WHEN id=8 THEN ? ELSE ? END')
    .run(seededAt-365*DAY,seededAt-DAY,seededAt+365*DAY);
  const auth=new Auth(first,now), admin=auth.login('admin@uco.es','Demo2026!').user;
  new CictSystem(first,now).updateContract(admin,2,{contractStart:'2026-11-01',contractEnd:'2028-07-01',active:true});
  const custom=first.prepare('SELECT * FROM users WHERE id=2').get();
  first.prepare("UPDATE users SET name='Personal técnico propio' WHERE id=5").run();
  const renamed=first.prepare('SELECT * FROM users WHERE id=5').get();
  const session=auth.login('externa@emailex.es','Demo2026!');
  const users=first.prepare('SELECT id,name,email,role,company,passwordHash,active FROM users ORDER BY id').all();
  const bookings=first.prepare('SELECT * FROM bookings ORDER BY id').all();
  const sessions=first.prepare('SELECT * FROM sessions ORDER BY userId').all();
  first.close();
  const second=openDatabase(path);
  try {
    seedDatabase(second,seededAt+DAY);
    const migrated=second.prepare('SELECT * FROM users ORDER BY id').all();
    seedDatabase(second,seededAt+2*DAY);
    assert.deepEqual(second.prepare('SELECT * FROM users ORDER BY id').all(),migrated);
    assert.deepEqual(second.prepare('SELECT * FROM users WHERE id=2').get(),custom);
    assert.deepEqual(second.prepare('SELECT * FROM users WHERE id=5').get(),renamed);
    assert.deepEqual(second.prepare('SELECT id,name,email,role,company,passwordHash,active FROM users ORDER BY id').all(),users);
    assert.deepEqual(second.prepare('SELECT * FROM bookings ORDER BY id').all(),bookings);
    assert.deepEqual(second.prepare('SELECT * FROM sessions ORDER BY userId').all(),sessions);
    const reopenedAuth=new Auth(second,now), user=reopenedAuth.session(session.token).user;
    assert.equal(user.contractStart,parseLocalDateTime('2025-12-05T00:00'));
    assert.equal(user.contractEnd,parseLocalDateTime('2027-12-05T23:59')+59_999);
    assert.equal(second.prepare('SELECT contractEnd FROM users WHERE id=8').get()!.contractEnd,parseLocalDateTime('2026-12-04T23:59')+59_999);
    assert.equal(new CictSystem(second,now).availability(user,{instrumentId:4,startsAt:'2027-12-03T19:00',endsAt:'2027-12-03T20:00',purpose:'Último viernes después de migrar'}).available,true);
    assert.throws(()=>reopenedAuth.login('caducado@emailex.es','Demo2026!'),/no está vigente/);
  } finally { second.close(); }
});

test('Persistencia: reserva y sesión sobreviven al cierre y reapertura de SQLite', t => {
  const folder=mkdtempSync(join(tmpdir(),'sg-cict-test-')), path=join(folder,'demo.sqlite');
  t.after(() => rmSync(folder,{recursive:true,force:true}));
  const now=()=>parseLocalDateTime('2026-11-24T09:00');
  const first=openDatabase(path); seedDatabase(first,now());
  const auth=new Auth(first,now), session=auth.login('uco@uco.es','Demo2026!');
  const id=new CictSystem(first,now).createBooking(session.user,{instrumentId:4,startsAt:'2026-11-27T10:00',endsAt:'2026-11-27T11:00',purpose:'Comprobación de persistencia entre arranques'});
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

test('Correos: un destino ocupado conserva ambas cuentas y permite migrar el resto al arrancar', t => {
  const db=openDatabase(); t.after(()=>db.close());
  const now=()=>parseLocalDateTime('2026-11-24T09:00');
  seedDatabase(db,now());
  const admin=new Auth(db,now).login('admin@uco.es','Demo2026!').user;
  db.prepare("UPDATE users SET email=substr(email,1,instr(email,'@')) || 'demo.local'").run();
  const session=new Auth(db,now).login('externa@demo.local','Demo2026!');
  new CictSystem(db,now).createExternal(admin,{name:'Otra persona',email:'externa@emailex.es',company:'Otro laboratorio',password:'OtraClaveLarga2026!',contractStart:'2026-11-01',contractEnd:'2027-11-01'});
  const users=db.prepare('SELECT id,name,role,company,passwordHash,contractStart,contractEnd,active FROM users ORDER BY id').all();
  const bookings=db.prepare('SELECT * FROM bookings ORDER BY id').all();
  const sessions=db.prepare('SELECT * FROM sessions ORDER BY userId').all();
  seedDatabase(db,now()); seedDatabase(db,now());
  assert.deepEqual(db.prepare('SELECT email FROM users ORDER BY id').all().map(row=>row.email),[
    'admin@uco.es','uco@uco.es','externa@demo.local','tecnico@uco.es',
    'tecnico2@uco.es','contable@uco.es','consulta@uco.es','caducado@emailex.es','externa@emailex.es',
  ]);
  assert.deepEqual(db.prepare('SELECT id,name,role,company,passwordHash,contractStart,contractEnd,active FROM users ORDER BY id').all(),users);
  assert.deepEqual(db.prepare('SELECT * FROM bookings ORDER BY id').all(),bookings);
  assert.deepEqual(db.prepare('SELECT * FROM sessions ORDER BY userId').all(),sessions);
  const auth=new Auth(db,now);
  assert.equal(auth.session(session.token).user.email,'externa@demo.local');
  assert.equal(auth.login('externa@demo.local','Demo2026!').user.id,3);
  assert.equal(auth.login('externa@emailex.es','OtraClaveLarga2026!').user.id,9);
});

test('Correos: los dominios de cuentas creadas por administración no cambian al reiniciar', t => {
  const folder=mkdtempSync(join(tmpdir(),'sg-cict-custom-emails-')), path=join(folder,'custom.sqlite');
  t.after(() => rmSync(folder,{recursive:true,force:true}));
  const now=()=>parseLocalDateTime('2026-11-24T09:00');
  const first=openDatabase(path); seedDatabase(first,now());
  const auth=new Auth(first,now), admin=auth.login('admin@uco.es','Demo2026!').user;
  const system=new CictSystem(first,now);
  for (const email of ['cliente@demo.local','cliente@emailex.es','otro@demo.local']) {
    system.createExternal(admin,{name:'Cliente de laboratorio',email,company:'Laboratorio propio',password:'ClienteClaveLarga2026!',contractStart:'2026-11-01',contractEnd:'2027-11-01'});
  }
  const session=auth.login('cliente@demo.local','ClienteClaveLarga2026!');
  const users=first.prepare('SELECT * FROM users ORDER BY id').all();
  const sessions=first.prepare('SELECT * FROM sessions ORDER BY userId').all();
  first.close();
  const second=openDatabase(path);
  try {
    seedDatabase(second,now()); seedDatabase(second,now());
    assert.deepEqual(second.prepare('SELECT * FROM users ORDER BY id').all(),users);
    assert.deepEqual(second.prepare('SELECT * FROM sessions ORDER BY userId').all(),sessions);
    const reopenedAuth=new Auth(second,now);
    assert.equal(reopenedAuth.session(session.token).user.email,'cliente@demo.local');
    assert.equal(reopenedAuth.login('cliente@emailex.es','ClienteClaveLarga2026!').user.id,10);
    assert.equal(reopenedAuth.login('otro@demo.local','ClienteClaveLarga2026!').user.id,11);
  } finally { second.close(); }
});

test('Reinicio: resetDatabase limpia tarifas, suspensiones y documentos contables sin error de claves foráneas', t => {
  const db=openDatabase(); t.after(()=>db.close());
  const now=parseLocalDateTime('2026-12-10T09:00');
  seedDatabase(db,now);
  const auth=new Auth(db,()=>now), admin=auth.login('admin@uco.es','Demo2026!').user;
  const system=new CictSystem(db,()=>now), accounting=new Accounting(db,system,()=>now);
  accounting.updateRate(admin,4,'99.50');
  accounting.createInvoice(admin,'2026-11',2);
  accounting.archiveReport(admin,'2026-11');
  system.setInstrumentStatusAlerts(admin,false);
  system.sendContactMessage(admin,{subject:'Prueba reset',message:'Mensaje de contacto que debe limpiarse al reiniciar.'});
  db.prepare('INSERT INTO account_suspensions(userId,untilAt,createdAt) VALUES(3,?,?)').run(now+DAY,now);
  resetDatabase(db,now);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get()!.n,8);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM instruments').get()!.n,6);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM instrument_rates').get()!.n,6);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM accounting_documents').get()!.n,0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM account_suspensions').get()!.n,0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM notification_preferences').get()!.n,0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM contact_messages').get()!.n,0);
  assert.equal(db.prepare('SELECT hourlyRateCents FROM instrument_rates WHERE instrumentId=4').get()!.hourlyRateCents,1500);
});
