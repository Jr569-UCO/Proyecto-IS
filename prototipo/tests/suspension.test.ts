import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApplication } from '../src/server.ts';
import { DAY, parseLocalDateTime } from '../src/time.ts';

test('HU25: suspensión de 24 h, franja reutilizable y recuperación automática del acceso', async t => {
  let timestamp=parseLocalDateTime('2026-12-10T09:00');
  const app=createApplication({databasePath:':memory:',now:()=>timestamp});
  app.db.exec('DELETE FROM bookings');
  await new Promise<void>(done=>app.server.listen(0,'127.0.0.1',done));
  t.after(()=>new Promise<void>(done=>app.server.close(()=>done())));
  const base='http://127.0.0.1:'+(app.server.address() as {port:number}).port;
  const login=async(email:string)=>{
    const response=await fetch(base+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:'Demo2026!'})});
    const body=await response.json();
    return {response,body,cookie:response.headers.get('set-cookie')?.split(';')[0]??''};
  };
  const external=await login('externa@emailex.es'),uco=await login('uco@uco.es'),admin=await login('admin@uco.es');
  const call=(session:typeof external,path:string,body?:unknown)=>fetch(base+'/api/'+path,{
    method:body===undefined?'GET':'POST',headers:{Cookie:session.cookie,'Content-Type':'application/json','X-CSRF-Token':session.body.csrf},
    body:body===undefined?undefined:JSON.stringify(body),
  });
  const slot={instrumentId:4,startsAt:'2026-12-11T10:00',endsAt:'2026-12-11T11:00',purpose:'Reserva con cancelación comprobable'};
  const first=await(await call(external,'bookings',slot)).json();
  timestamp=parseLocalDateTime(slot.startsAt)-DAY;
  const free=await call(external,'bookings/'+first.id+'/cancel',{});
  assert.equal((await free.json()).suspendedUntil,null,'Exactamente 24 horas no suspende.');
  assert.equal((await call(external,'state')).status,200);
  const second=await(await call(external,'bookings',slot)).json();
  timestamp++;
  const cancelled=await call(external,'bookings/'+second.id+'/cancel',{});
  assert.equal(cancelled.status,200);
  assert.deepEqual(await cancelled.json(),{billable:true,suspendedUntil:timestamp+DAY});
  const blocked=await call(external,'state');
  assert.equal(blocked.status,403);assert.equal((await blocked.json()).code,'ACCOUNT_SUSPENDED');
  const refused=await login('externa@emailex.es');
  assert.equal(refused.response.status,403);assert.match(refused.body.error,/24 horas.*Podrás acceder de nuevo/);
  assert.equal((await call(external,'availability',slot)).status,403);
  assert.equal((await call(external,'bookings',slot)).status,403);
  assert.equal((await call(uco,'availability',slot)).status,200);
  assert.equal((await call(uco,'bookings',slot)).status,201);
  assert.equal((await call(external,'logout',{})).status,200,'Una cuenta suspendida puede cerrar sesión.');
  timestamp+=DAY-1;
  assert.equal((await login('externa@emailex.es')).response.status,403);
  timestamp++;
  assert.equal((await login('externa@emailex.es')).response.status,200,'El límite exacto de 24 h restablece el acceso.');
  // Si administración cancela por otro usuario, la suspensión corresponde al titular.
  const future={...slot,startsAt:'2026-12-14T10:00',endsAt:'2026-12-14T11:00'};
  const third=await(await call(await login('uco@uco.es'),'bookings',future)).json();
  timestamp=parseLocalDateTime(future.startsAt)-DAY+1;
  const freshAdmin=await login('admin@uco.es');
  assert.equal((await call(freshAdmin,'bookings/'+third.id+'/cancel',{})).status,200);
  assert.equal((await call(freshAdmin,'state')).status,200);
  assert.equal((await login('uco@uco.es')).response.status,403);
  assert.equal(app.db.prepare('SELECT billableCancellation FROM bookings WHERE id=?').get(second.id)!.billableCancellation,1);
});

test('HU25: suspensión, cargo y liberación se revierten juntos si falla el aviso; mantenimiento exento', t => {
  let timestamp=parseLocalDateTime('2026-12-10T09:00');
  const app=createApplication({databasePath:':memory:',now:()=>timestamp});t.after(()=>app.db.close());
  app.db.exec('DELETE FROM bookings');
  const user=app.auth.login('uco@uco.es','Demo2026!').user;
  const tech=app.auth.login('tecnico@uco.es','Demo2026!').user;
  const slot={instrumentId:4,startsAt:'2026-12-11T10:00',endsAt:'2026-12-11T11:00',purpose:'Cancelación para comprobar atomicidad'};
  const id=app.system.createBooking(user,slot);
  timestamp=parseLocalDateTime(slot.startsAt)-1;
  app.db.exec("CREATE TRIGGER fallo_aviso BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT,'fallo simulado'); END");
  assert.throws(()=>app.system.cancelBooking(user,id),/fallo simulado/);
  assert.equal(app.db.prepare('SELECT status FROM bookings WHERE id=?').get(id)!.status,'confirmada');
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM account_suspensions').get()!.n,0);
  app.db.exec('DROP TRIGGER fallo_aviso');
  const maintenance=app.system.createBooking(tech,{...slot,startsAt:'2026-12-11T12:00',endsAt:'2026-12-11T13:00',kind:'mantenimiento'});
  assert.deepEqual(app.system.cancelBooking(tech,maintenance),{billable:false,suspendedUntil:null});
});
