import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openLibsqlDatabase } from '../src/libsql-database.ts';
import { transaction } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { Auth } from '../src/auth.ts';
import { CictSystem } from '../src/system.ts';
import { Accounting } from '../src/accounting.ts';
import { DAY, parseLocalDateTime } from '../src/time.ts';
import { Worker } from 'node:worker_threads';
import { execFileSync } from 'node:child_process';
import { openDatabase } from '../src/database.ts';
import { copyDatabase } from '../scripts/migrate-to-turso.ts';

test('Persistencia libSQL: conexiones independientes comparten sesión, tarifas y documentos inmutables meses después', t => {
  const folder=mkdtempSync(join(tmpdir(),'sg-cict-libsql-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const url='file:'+join(folder,'shared.sqlite');
  let timestamp=parseLocalDateTime('2026-12-10T09:00');
  const now=()=>timestamp;
  const first=openLibsqlDatabase(url);seedDatabase(first,now());
  first.prepare('INSERT INTO account_suspensions(userId,untilAt,createdAt) VALUES(3,?,?)').run(now()+DAY,now());
  const auth=new Auth(first,now),session=auth.login('contable@uco.es','Demo2026!');
  const accounting=new Accounting(first,new CictSystem(first,now),now);
  const invoice=accounting.createInvoice(session.user,'2026-11',2).document;
  const report=accounting.archiveReport(session.user,'2026-11');
  accounting.updateRate(session.user,5,'333.33');
  assert.throws(()=>transaction(first,()=>{
    first.prepare('UPDATE instrument_rates SET hourlyRateCents=1 WHERE instrumentId=5').run();
    throw new Error('Revertir la transacción completa');
  }),/Revertir/);
  assert.equal(first.prepare('SELECT hourlyRateCents FROM instrument_rates WHERE instrumentId=5').get()!.hourlyRateCents,33333);
  const second=openLibsqlDatabase(url);
  assert.throws(()=>new Auth(second,now).login('externa@emailex.es','Demo2026!'),/Cuenta suspendida/);
  assert.equal(new Auth(second,now).session(session.token).user.id,6,'La sesión no depende de la conexión que la creó.');
  const other=new Accounting(second,new CictSystem(second,now),now);
  assert.deepEqual(other.document(session.user,invoice.id),invoice);
  assert.equal(other.createInvoice(session.user,'2026-11',2).created,false);
  assert.equal(second.prepare('SELECT COUNT(*) AS n FROM accounting_documents WHERE kind=\'factura\'').get()!.n,1);
  first.close();second.close();
  timestamp=parseLocalDateTime('2027-06-10T09:00');
  const reopened=openLibsqlDatabase(url);t.after(()=>reopened.close());seedDatabase(reopened,now());
  const user=new Auth(reopened,now).login('contable@uco.es','Demo2026!').user;
  assert.equal(new Auth(reopened,now).login('externa@emailex.es','Demo2026!').user.id,3);
  const historical=new Accounting(reopened,new CictSystem(reopened,now),now);
  assert.deepEqual(historical.document(user,invoice.id),invoice);
  assert.deepEqual(historical.document(user,report.id),report);
  assert.equal(historical.rates(user).find(r=>r.instrumentId===5)?.hourlyRateCents,33333);
});

test('Migración: conserva reservas, tarifas, sesiones y documentos; rechaza un destino ocupado', t => {
  const source=openDatabase(),target=openDatabase();t.after(()=>{source.close();target.close();});
  const now=()=>parseLocalDateTime('2026-12-10T09:00');seedDatabase(source,now());
  source.prepare('INSERT INTO account_suspensions(userId,untilAt,createdAt) VALUES(3,?,?)').run(now()+DAY,now());
  const session=new Auth(source,now).login('contable@uco.es','Demo2026!');
  const sourceSystem=new CictSystem(source,now);
  sourceSystem.setInstrumentStatusAlerts(session.user,false);
  sourceSystem.sendContactMessage(session.user,{subject:'Migración',message:'Consulta persistida antes de migrar a Turso.'});
  const invoice=new Accounting(source,sourceSystem,now).createInvoice(session.user,'2026-11',2).document;
  assert.ok(copyDatabase(source,target)>0);
  assert.equal(new Auth(target,now).session(session.token).user.id,6);
  assert.equal(new Auth(target,now).session(session.token).user.statusAlertsEnabled,0);
  assert.equal(target.prepare('SELECT COUNT(*) AS n FROM contact_messages').get()!.n,1);
  assert.throws(()=>new Auth(target,now).login('externa@emailex.es','Demo2026!'),/Cuenta suspendida/);
  assert.deepEqual(new Accounting(target,new CictSystem(target,now),now).document(session.user,invoice.id),invoice);
  assert.deepEqual(target.prepare('SELECT * FROM bookings ORDER BY id').all(),source.prepare('SELECT * FROM bookings ORDER BY id').all());
  assert.throws(()=>copyDatabase(source,target),/ya contiene datos/);
  assert.equal(target.prepare('SELECT COUNT(*) AS n FROM accounting_documents').get()!.n,1);
});

test('Vercel persistente: el worker compilado conecta por HTTP y comparte documentos y sesiones entre instancias', async t => {
  const folder=mkdtempSync(join(tmpdir(),'sg-cict-libsql-http-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  execFileSync(process.execPath,['scripts/build.ts']);
  const service=new Worker(new URL('./fixtures/libsql-http-server.mjs',import.meta.url),{workerData:{databasePath:join(folder,'remote.sqlite')}});
  t.after(()=>service.terminate());
  const port=await new Promise<number>((resolve,reject)=>{service.once('message',resolve);service.once('error',reject);});
  const saved=process.env.VERCEL;process.env.VERCEL='1';
  let first:ReturnType<typeof openLibsqlDatabase>;
  try{first=openLibsqlDatabase('http://127.0.0.1:'+port,'test-credential');}
  finally{if(saved===undefined)delete process.env.VERCEL;else process.env.VERCEL=saved;}
  t.after(()=>first.close());
  const now=()=>parseLocalDateTime('2026-12-10T09:00');
  seedDatabase(first,now());
  const session=new Auth(first,now).login('contable@uco.es','Demo2026!');
  const invoice=new Accounting(first,new CictSystem(first,now),now).createInvoice(session.user,'2026-11',2).document;
  const second=openLibsqlDatabase('http://127.0.0.1:'+port,'test-credential');t.after(()=>second.close());
  assert.equal(new Auth(second,now).session(session.token).user.id,6);
  assert.deepEqual(new Accounting(second,new CictSystem(second,now),now).document(session.user,invoice.id),invoice);
  assert.throws(()=>openLibsqlDatabase('http://127.0.0.1:'+port,'invalid-credential'),/401/,'Una conexión rechazada no cae en una base temporal.');
});
