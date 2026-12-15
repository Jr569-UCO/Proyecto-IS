import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApplication } from '../src/server.ts';
import { HOUR, parseLocalDateTime } from '../src/time.ts';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { Auth } from '../src/auth.ts';
import { CictSystem } from '../src/system.ts';
import { Accounting } from '../src/accounting.ts';

test('Contabilidad HTTP: tarifas por equipo, factura PDF y archivo mensual con permisos', async t => {
  const app=createApplication({databasePath:':memory:',now:()=>parseLocalDateTime('2026-12-10T09:00')});
  app.db.exec('DELETE FROM bookings');
  const start=parseLocalDateTime('2026-11-27T10:00');
  app.db.prepare("INSERT INTO bookings(userId,instrumentId,startsAt,endsAt,status,kind,purpose,actualStart,actualEnd,createdAt) VALUES(2,4,?,?,'finalizada','experimento','Uso para facturar',?,?,?)")
    .run(start,start+2*HOUR,start,start+1.5*HOUR,start-HOUR);
  await new Promise<void>((done,reject)=>{app.server.once('error',reject);app.server.listen(0,'127.0.0.1',done);});
  t.after(()=>new Promise<void>(done=>app.server.close(()=>done())));
  const base='http://127.0.0.1:'+(app.server.address() as {port:number}).port;
  let cookie='',csrf='';
  const call=(path:string,body?:unknown)=>fetch(base+'/api/'+path,{
    method:body===undefined?'GET':'POST',headers:{Cookie:cookie,...(body===undefined?{}:{'Content-Type':'application/json','X-CSRF-Token':csrf})},
    body:body===undefined?undefined:JSON.stringify(body),
  });
  const login=async(email:string)=>{
    const response=await call('login',{email,password:'Demo2026!'});
    assert.equal(response.status,200);cookie=response.headers.get('set-cookie')!.split(';')[0];csrf=(await response.json()).csrf;
  };
  await login('contable@uco.es');
  const overview=await call('accounting?month=2026-11');
  assert.equal(overview.status,200);
  assert.ok((await overview.json()).rates.length===6);
  assert.equal((await call('rates/4',{hourlyRate:'20.00'})).status,200);
  const created=await call('invoices',{month:'2026-11',userId:2});
  assert.equal(created.status,201);
  const invoice=await created.json();
  assert.equal(invoice.totalCents,3000);
  assert.equal(invoice.kind,'factura');
  const pdf=await call('documents/'+invoice.id+'.pdf');
  assert.equal(pdf.status,200);assert.equal(pdf.headers.get('content-type'),'application/pdf');
  assert.match(pdf.headers.get('content-disposition')!,/attachment.*\.pdf/);
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0,5).toString(),'%PDF-');
  assert.equal((await call('invoices',{month:'2026-11',userId:2})).status,200,'La repetición devuelve la factura emitida, sin duplicarla.');
  assert.equal((await call('rates/4',{hourlyRate:'99.99'})).status,200);
  assert.equal((await(await call('documents/'+invoice.id)).json()).totalCents,3000);
  const archived=await call('monthly-reports',{month:'2026-11'});assert.equal(archived.status,200);
  assert.equal((await archived.json()).kind,'informe');
  assert.equal((await call('monthly-reports',{month:'2026-12'})).status,409);
  assert.equal((await call('invoices',{month:'2026-11',userId:999})).status,404);
  for (const hourlyRate of ['-1','NaN','1.001','1e3','1000001']) assert.equal((await call('rates/4',{hourlyRate})).status,400);
  await login('uco@uco.es');
  for (const path of ['accounting?month=2026-11','documents/'+invoice.id,'documents/'+invoice.id+'.pdf']) assert.equal((await call(path)).status,403);
  assert.equal((await call('invoices',{month:'2026-11',userId:2})).status,403);
  assert.equal((await call('rates/4',{hourlyRate:'10'})).status,403);
});

test('HU23/HU25: la factura usa la tarifa de cada equipo, cobra cancelaciones tardías y excluye las gratuitas', t => {
  const db=openDatabase();t.after(()=>db.close());
  let timestamp=parseLocalDateTime('2026-11-24T09:00');
  const now=()=>timestamp;seedDatabase(db,now());db.exec('DELETE FROM bookings');
  const auth=new Auth(db,now),admin=auth.login('admin@uco.es','Demo2026!').user,user=auth.login('uco@uco.es','Demo2026!').user;
  const system=new CictSystem(db,now),accounting=new Accounting(db,system,now);
  const input=(instrumentId:number,day:string,start:string,end:string)=>({instrumentId,startsAt:day+'T'+start,endsAt:day+'T'+end,purpose:'Ensayo de facturación por instrumento'});
  const used=system.createBooking(user,input(4,'2026-11-27','10:00','12:00'));
  const late=system.createBooking(user,input(1,'2026-11-30','10:00','12:00'));
  const free=system.createBooking(user,input(2,'2026-11-30','12:00','13:00'));
  timestamp=parseLocalDateTime('2026-11-27T10:00');system.recordUsage(admin,used,'start');
  timestamp+=1.5*HOUR;system.recordUsage(admin,used,'finish');
  timestamp=parseLocalDateTime('2026-11-29T12:00');assert.equal(system.cancelBooking(user,free).billable,false);
  timestamp=parseLocalDateTime('2026-11-29T12:01');assert.equal(system.cancelBooking(user,late).billable,true);
  timestamp=parseLocalDateTime('2026-12-01T09:00');
  accounting.updateRate(admin,4,'10.01');accounting.updateRate(admin,1,'50.10');accounting.updateRate(admin,2,'200.00');
  const invoice=accounting.createInvoice(admin,'2026-11',user.id).document;
  assert.equal(invoice.lines.length,2);
  assert.equal(invoice.lines.find(line=>line.instrumentId===4)?.usageAmountCents,1502);
  assert.equal(invoice.lines.find(line=>line.instrumentId===1)?.cancellationAmountCents,10020);
  assert.equal(invoice.totalCents,11522);
  assert.equal(invoice.lines.some(line=>line.instrumentId===2),false);
});

test('HU24: archivar y avisar es atómico, idempotente y no depende de la tarifa actual', t => {
  const db=openDatabase();t.after(()=>db.close());
  const now=()=>parseLocalDateTime('2026-12-10T09:00');seedDatabase(db,now());
  const actor=new Auth(db,now).login('contable@uco.es','Demo2026!').user;
  const accounting=new Accounting(db,new CictSystem(db,now),now);
  db.exec("CREATE TRIGGER fallo_archivo BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT,'fallo simulado'); END");
  assert.throws(()=>accounting.archiveReport(actor,'2026-11'),/fallo simulado/);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM accounting_documents').get()!.n,0);
  db.exec('DROP TRIGGER fallo_archivo');
  const report=accounting.archiveReport(actor,'2026-11');
  const notifications=db.prepare("SELECT COUNT(*) AS n FROM notifications WHERE title='Informe mensual disponible'").get()!.n;
  accounting.updateRate(actor,5,'999.99');
  assert.deepEqual(accounting.archiveReport(actor,'2026-11'),report);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM notifications WHERE title='Informe mensual disponible'").get()!.n,notifications);
});
