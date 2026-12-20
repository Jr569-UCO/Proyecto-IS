import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.ts';
import { seedDatabase } from '../src/seed.ts';
import { CictSystem } from '../src/system.ts';
import { Auth, USER_COLUMNS } from '../src/auth.ts';
import { DAY, HOUR, parseLocalDateTime, localDateTime } from '../src/time.ts';
import type { User, BookingInput, Booking } from '../src/model.ts';

const BASE = parseLocalDateTime('2026-11-24T09:00');
function fixture(t: TestContext) {
  const db = openDatabase(); let now = BASE;
  seedDatabase(db, now); t.after(() => db.close());
  const system = new CictSystem(db, () => now), auth = new Auth(db, () => now);
  const user = (id: number) => db.prepare('SELECT ' + USER_COLUMNS + ' FROM users WHERE id=?').get(id) as unknown as User;
  const input = (instrumentId = 4, days = 3, start = '10:00', end = '12:00'): BookingInput => ({ instrumentId,
    startsAt: localDateTime(BASE + days * DAY).slice(0,10) + 'T' + start,
    endsAt: localDateTime(BASE + days * DAY).slice(0,10) + 'T' + end, purpose: 'Experimento para verificar las reglas' });
  const booking = (id: number) => db.prepare('SELECT * FROM bookings WHERE id=?').get(id) as unknown as Booking;
  return { db, system, auth, user, input, booking, setNow: (value: number) => { now = value; } };
}

test('Acceso: contraseña incorrecta y contrato vencido se rechazan', t => {
  const f=fixture(t);
  assert.throws(() => f.auth.login('uco@uco.es','incorrecta'), /no son correctos/);
  assert.throws(() => f.auth.login('caducado@emailex.es','Demo2026!'), /no está vigente/);
});
test('Sesión: datos públicos, token resumido, caducidad y cierre', t => {
  const f=fixture(t), session=f.auth.login('uco@uco.es','Demo2026!');
  assert.equal(f.auth.session(session.token).user.id,2);
  assert.equal('passwordHash' in session.user,false);
  assert.notEqual(f.db.prepare('SELECT tokenHash FROM sessions').get()!.tokenHash,session.token);
  f.auth.logout(session.token); assert.throws(() => f.auth.session(session.token), /Inicia sesión/);
  const next=f.auth.login('uco@uco.es','Demo2026!'); f.setNow(BASE+8*HOUR);
  assert.throws(() => f.auth.session(next.token), /Inicia sesión/);
});
test('Fechas: Madrid resuelve verano, invierno y fechas inexistentes', () => {
  assert.equal(new Date(parseLocalDateTime('2026-07-15T10:00')).toISOString(),'2026-07-15T08:00:00.000Z');
  assert.equal(new Date(parseLocalDateTime('2026-12-15T10:00')).toISOString(),'2026-12-15T09:00:00.000Z');
  assert.throws(() => parseLocalDateTime('2026-02-30T10:00'), /no existe/);
});
test('Reservas: 08:00–20:00 es válido; se rechazan horario nocturno e intervalos invertidos', t => {
  const f=fixture(t); assert.ok(f.system.createBooking(f.user(2),f.input(4,3,'08:00','20:00')));
  assert.throws(() => f.system.createBooking(f.user(2),f.input(4,6,'07:59','10:00')), /horario permitido/);
  assert.throws(() => f.system.createBooking(f.user(2),f.input(4,6,'12:00','10:00')), /posterior/);
});
test('Reservas: sábados y domingos se rechazan al consultar y confirmar, también para mantenimiento', t => {
  const f=fixture(t), before=f.db.prepare('SELECT COUNT(*) AS n FROM bookings').get()!.n;
  for (const day of ['2026-11-28','2026-11-29']) {
    for (const [id,kind] of [[2,'experimento'],[3,'experimento'],[4,'mantenimiento'],[1,'mantenimiento']] as const) {
      const input={instrumentId:4,startsAt:day+'T10:00',endsAt:day+'T11:00',purpose:'Comprobación de fin de semana',kind};
      assert.throws(()=>f.system.availability(f.user(id),input),/lunes a viernes/);
      assert.throws(()=>f.system.createBooking(f.user(id),input),/lunes a viernes/);
    }
  }
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM bookings').get()!.n,before);
});
test('Catálogo: investigadores UCO y externos ven el nombre del técnico asignado y los usos autónomos', t => {
  const f=fixture(t);
  const supervised=f.system.createBooking(f.user(2),f.input(1,6));
  const autonomous=f.system.createBooking(f.user(2),f.input(4,6));
  for (const id of [2,3]) {
    const state=f.system.snapshot(f.user(id));
    assert.equal(state.bookings.find(b=>b.id===supervised)?.technicianName,f.user(f.booking(supervised).technicianId!).name);
    assert.equal(state.bookings.find(b=>b.id===autonomous)?.technicianName,null);
  }
});
test('Prioridad: el externo pierde la reserva y recibe un aviso para revisar el email, solo una vez', t => {
  const f=fixture(t), input=f.input(4,10);
  const external=f.system.createBooking(f.user(3),input);
  const before=f.system.snapshot(f.user(3)).notifications.length;
  f.system.availability(f.user(2),input);
  assert.equal(f.system.snapshot(f.user(3)).notifications.length,before);
  f.system.createBooking(f.user(2),input);
  assert.equal(f.booking(external).status,'desplazada');
  const notices=f.system.snapshot(f.user(3)).notifications.filter(n=>n.title==='Reserva desplazada por prioridad UCO');
  assert.equal(notices.length,1);
  assert.match(notices[0].message,/has perdido/i);
  assert.match(notices[0].message,/revisa.*email/i);
  assert.match(notices[0].message,/2026-12-04.*10:00.*12:00/);
  assert.ok(!f.system.snapshot(f.user(2)).notifications.some(n=>n.title==='Reserva desplazada por prioridad UCO'));
  assert.throws(()=>f.system.createBooking(f.user(2),input),/ocupada/);
  assert.equal(f.system.snapshot(f.user(3)).notifications.filter(n=>n.title==='Reserva desplazada por prioridad UCO').length,1);
});
test('Reservas: inicio y fin deben ser horas enteras al consultar y reservar, también en mantenimiento', t => {
  const f=fixture(t), before=f.db.prepare('SELECT COUNT(*) AS n FROM bookings').get()!.n;
  for (const [start,end] of [['09:12','10:10'],['09:12','10:00'],['09:00','10:10']]) {
    for (const [actor,kind] of [[f.user(2),'experimento'],[f.user(4),'mantenimiento']] as const) {
      const input={...f.input(4,6,start,end),kind};
      assert.throws(()=>f.system.availability(actor,input),/horas enteras/);
      assert.throws(()=>f.system.createBooking(actor,input),/horas enteras/);
    }
  }
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM bookings').get()!.n,before);
});
test('Reservas: se rechazan pasado, cambio de día y fechas fuera del contrato', t => {
  const f=fixture(t);
  assert.throws(() => f.system.createBooking(f.user(2),f.input(4,-1)), /futuro/);
  assert.throws(() => f.system.createBooking(f.user(2),f.input(4,367)), /vigencia/);
  const data=f.input(); data.endsAt=localDateTime(BASE+6*DAY).slice(0,10)+'T10:00';
  assert.throws(() => f.system.createBooking(f.user(2),data), /mismo día/);
});
test('Reservas: franjas consecutivas sin límite artificial de reservas', t => {
  const f=fixture(t);
  for (const [start,end] of [['10:00','11:00'],['11:00','12:00'],['12:00','13:00']]) f.system.createBooking(f.user(2),f.input(4,3,start,end));
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM bookings WHERE instrumentId=4 AND startsAt>=?').get(parseLocalDateTime(f.input().startsAt))!.n,3);
});
test('Reservas: prevalece la primera reserva UCO', t => {
  const f=fixture(t); f.system.createBooking(f.user(2),f.input());
  assert.throws(() => f.system.createBooking(f.user(2),f.input()), /ocupada/);
});
test('Prioridad: a más de siete días se desplaza la reserva externa y se genera aviso', t => {
  const f=fixture(t); f.system.createBooking(f.user(2),f.input(1,10));
  assert.equal(f.booking(4).status,'desplazada');
  assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM notifications WHERE userId=3 AND title LIKE '%desplazada%'").get()!.n,1);
});
test('Prioridad: exactamente siete días protege la reserva externa', t => {
  const f=fixture(t); f.setNow(f.booking(4).startsAt-7*DAY);
  assert.throws(() => f.system.createBooking(f.user(2),f.input(1,10)), /protegida/);
  assert.equal(f.booking(4).status,'confirmada');
});
test('Prioridad: menos de siete días tampoco permite desplazar', t => {
  const f=fixture(t); f.setNow(f.booking(4).startsAt-6*DAY);
  assert.throws(() => f.system.createBooking(f.user(2),f.input(1,10)), /protegida/);
});
test('Técnicos: asignación automática y rechazo cuando ambos están ocupados', t => {
  const f=fixture(t), first=f.system.createBooking(f.user(2),f.input(1,6)), second=f.system.createBooking(f.user(2),f.input(2,6));
  assert.notEqual(f.booking(first).technicianId,f.booking(second).technicianId);
  assert.throws(() => f.system.createBooking(f.user(2),f.input(3,6)), /técnico disponible/);
});
test('Sala compartida: instrumentos autónomos distintos admiten el mismo horario', t => {
  const f=fixture(t); f.system.resolveIncident(f.user(4),1,'Rotor revisado y equilibrado correctamente.');
  f.system.createBooking(f.user(2),f.input(4)); assert.ok(f.system.createBooking(f.user(3),f.input(6)));
});
test('Atomicidad: un fallo del aviso revierte reserva y desplazamiento', t => {
  const f=fixture(t), count=f.db.prepare('SELECT COUNT(*) AS n FROM bookings').get()!.n;
  f.db.exec("CREATE TRIGGER fallo_aviso BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT,'fallo simulado'); END");
  assert.throws(() => f.system.createBooking(f.user(2),f.input(1,10)), /fallo simulado/);
  assert.equal(f.booking(4).status,'confirmada'); assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM bookings').get()!.n,count);
});
test('Cancelación: exactamente 24 horas es gratuita; menos tiempo es facturable', t => {
  const f=fixture(t), first=f.system.createBooking(f.user(2),f.input());
  f.setNow(f.booking(first).startsAt-DAY); assert.equal(f.system.cancelBooking(f.user(2),first).billable,false);
  const second=f.system.createBooking(f.user(2),f.input(4,6));
  f.setNow(f.booking(second).startsAt-DAY+1); assert.equal(f.system.cancelBooking(f.user(2),second).billable,true);
});
test('Cancelación: no se puede cancelar la reserva de otro usuario', t => {
  const f=fixture(t), id=f.system.createBooking(f.user(2),f.input());
  assert.throws(() => f.system.cancelBooking(f.user(3),id), /propias reservas/);
});
test('HU25: cancelar libera instrumento y técnico; otro cliente reserva sin heredar la penalización', t => {
  for (const anticipation of [DAY,DAY-1]) {
    const f=fixture(t),input=f.input(1,6);
    const cancelled=f.system.createBooking(f.user(2),input);
    const technician=f.booking(cancelled).technicianId;
    f.setNow(f.booking(cancelled).startsAt-anticipation);
    assert.equal(f.system.cancelBooking(f.user(2),cancelled).billable,anticipation<DAY);
    assert.equal(f.system.availability(f.user(3),input).available,true);
    const replacement=f.system.createBooking(f.user(3),input);
    assert.equal(f.booking(replacement).status,'confirmada');
    assert.equal(f.booking(replacement).technicianId,technician);
    assert.equal(f.booking(replacement).billableCancellation,0);
    const row=f.system.report(f.user(6),'2026-11').find(row=>row.userId===2&&row.instrumentId===1);
    assert.equal(row?.cancellationHours??0,anticipation<DAY?2:0);
  }
});
test('Incidencias: bloqueo, conservación de citas y aviso a cada usuario afectado', t => {
  const f=fixture(t), before=f.booking(1).status;
  f.system.createIncident(f.user(2),1,'Vibraciones intensas al iniciar la observación.');
  assert.throws(() => f.system.createBooking(f.user(2),f.input(1,6)), /averiado/);
  assert.equal(f.booking(1).status,before);
  assert.equal(f.db.prepare("SELECT COUNT(DISTINCT userId) AS n FROM notifications WHERE title='Una avería afecta a tu reserva'").get()!.n,2);
});
test('Incidencias: se avisa al propietario de un uso que supera su franja sin reservas futuras', t => {
  const f=fixture(t), id=f.system.createBooking(f.user(2),f.input(4,3,'10:00','11:00'));
  f.setNow(f.booking(id).startsAt); f.system.recordUsage(f.user(1),id,'start');
  f.setNow(f.booking(id).endsAt+60_000);
  f.system.createIncident(f.user(1),4,'La balanza falla durante una sesión prolongada.');
  assert.equal(f.booking(id).status,'en_uso');
  const notices=f.system.snapshot(f.user(2)).notifications.filter(n=>n.title==='Una avería afecta a tu reserva');
  assert.equal(notices.length,1);
});
test('Incidencias: varias reservas afectadas generan un solo aviso por usuario', t => {
  const f=fixture(t), id=f.system.createBooking(f.user(2),f.input(4,3,'10:00','11:00'));
  f.system.createBooking(f.user(2),f.input(4,6));
  f.system.createBooking(f.user(3),f.input(4,7));
  f.system.createBooking(f.user(3),f.input(4,8));
  f.setNow(f.booking(id).startsAt); f.system.recordUsage(f.user(1),id,'start');
  f.setNow(f.booking(id).endsAt+60_000);
  f.system.createIncident(f.user(1),4,'La balanza presenta un fallo de lectura persistente.');
  for (const userId of [2,3]) {
    const notices=f.system.snapshot(f.user(userId)).notifications.filter(n=>n.title==='Una avería afecta a tu reserva');
    assert.equal(notices.length,1);
  }
});
test('Incidencias: resolver una de dos averías no libera el instrumento', t => {
  const f=fixture(t), first=f.system.createIncident(f.user(2),4,'El panel presenta un fallo persistente.'), second=f.system.createIncident(f.user(2),4,'El sensor necesita una calibración completa.');
  f.system.resolveIncident(f.user(4),first,'Panel sustituido y verificado correctamente.');
  assert.throws(() => f.system.createBooking(f.user(2),f.input()), /averiado/);
  f.system.resolveIncident(f.user(4),second,'Sensor calibrado y lectura verificada.');
  assert.ok(f.system.createBooking(f.user(2),f.input()));
});
test('Incidencias: un investigador no puede registrar la reparación', t => {
  const f=fixture(t); assert.throws(() => f.system.resolveIncident(f.user(2),1,'Todo reparado y comprobado.'), /permiso/);
});
test('Mantenimiento: se rechazan conflictos y se reserva el técnico sin desplazar citas', t => {
  const f=fixture(t);
  assert.throws(() => f.system.createBooking(f.user(4),{...f.input(1,1,'09:00','11:00'),kind:'mantenimiento'}), /citas se conservan/);
  const id=f.system.createBooking(f.user(4),{...f.input(4,6),kind:'mantenimiento'});
  assert.equal(f.booking(id).technicianId,4);
  assert.throws(() => f.system.createBooking(f.user(2),f.input(4,6)), /ocupada/);
});
test('Mantenimiento: programar una reparación no declara reparado el equipo', t => {
  const f=fixture(t); assert.ok(f.system.createBooking(f.user(4),{...f.input(6,6),kind:'mantenimiento'}));
  assert.throws(() => f.system.createBooking(f.user(2),f.input(6,7)), /averiado/);
});
test('Uso real: técnico asignado, inicio dentro de la franja y fin posterior', t => {
  const f=fixture(t), id=f.system.createBooking(f.user(2),f.input(1));
  // Cerramos la sesión de ejemplo antes de avanzar el reloj al viernes.
  const running=f.db.prepare("SELECT id FROM bookings WHERE status='en_uso'").get() as {id:number};
  f.system.recordUsage(f.user(4),running.id,'finish');
  assert.throws(() => f.system.recordUsage(f.user(4),id,'start'), /durante la franja/);
  assert.throws(() => f.system.recordUsage(f.user(4),id,'finish'), /Primero/);
  f.setNow(f.booking(id).startsAt); assert.throws(() => f.system.recordUsage(f.user(5),id,'start'), /no está asignada/);
  f.system.recordUsage(f.user(4),id,'start'); f.setNow(f.booking(id).startsAt+HOUR);
  f.system.recordUsage(f.user(4),id,'finish'); assert.equal(f.booking(id).status,'finalizada');
});
test('Informes: prorrateo por mes de una sesión prolongada', t => {
  const f=fixture(t), start=parseLocalDateTime('2026-10-31T19:50'), end=parseLocalDateTime('2026-11-01T00:30');
  f.db.prepare("INSERT INTO bookings (userId,instrumentId,technicianId,startsAt,endsAt,status,kind,purpose,actualStart,actualEnd,createdAt) VALUES (3,4,NULL,?,?,'finalizada','experimento','Sesión extendida',?,?,?)").run(start-10*60_000,start+10*60_000,start,end,BASE);
  const row=f.system.report(f.user(6),'2026-11').find(r => r.userId===3 && r.instrumentName==='Balanza analítica');
  assert.equal(row?.usageHours,.5); assert.equal(row?.cancellationHours,0);
});
test('Informes: cancelaciones tardías separadas del uso real', t => {
  const f=fixture(t), id=f.system.createBooking(f.user(2),f.input());
  f.setNow(f.booking(id).startsAt-HOUR); f.system.cancelBooking(f.user(2),id);
  const row=f.system.report(f.user(6),'2026-11').find(r => r.instrumentName==='Balanza analítica');
  assert.equal(row?.usageHours,0); assert.equal(row?.cancellationHours,2);
});
test('Informes: el total suma los conceptos publicados tras redondear a dos decimales', t => {
  const f=fixture(t), first=f.system.createBooking(f.user(2),f.input(4,3,'10:00','11:00'));
  const second=f.system.createBooking(f.user(2),f.input(4,3,'12:00','13:00'));
  f.setNow(f.booking(first).startsAt); f.system.recordUsage(f.user(1),first,'start');
  f.setNow(f.booking(first).startsAt+18_000); f.system.recordUsage(f.user(1),first,'finish');
  f.system.cancelBooking(f.user(2),second);
  const row=f.system.report(f.user(6),'2026-11').find(r=>r.userId===2 && r.instrumentName==='Balanza analítica');
  assert.ok(row);
  assert.deepEqual({usageHours:row.usageHours,cancellationHours:row.cancellationHours,totalHours:row.totalHours},
    {usageHours:0.01,cancellationHours:1,totalHours:1.01});
});
test('Informes: las sesiones de un grupo se suman antes de redondear el uso', t => {
  const f=fixture(t);
  for (const [start,end] of [['10:00','11:00'],['12:00','13:00']]) {
    const id=f.system.createBooking(f.user(2),f.input(4,3,start,end));
    f.setNow(f.booking(id).startsAt); f.system.recordUsage(f.user(1),id,'start');
    f.setNow(f.booking(id).startsAt+9_000); f.system.recordUsage(f.user(1),id,'finish');
  }
  const rows=f.system.report(f.user(6),'2026-11').filter(r=>r.userId===2 && r.instrumentName==='Balanza analítica');
  assert.equal(rows.length,1);
  assert.deepEqual({usageHours:rows[0].usageHours,cancellationHours:rows[0].cancellationHours,totalHours:rows[0].totalHours},
    {usageHours:0.01,cancellationHours:0,totalHours:0.01});
});
test('Informes: los empates decimales redondean hacia arriba sin pérdida de precisión', t => {
  const f=fixture(t);
  for (const [userId,start,end,duration] of [[2,'10:00','11:00',522_000],[3,'12:00','14:00',3_618_000]] as const) {
    const id=f.system.createBooking(f.user(userId),f.input(4,3,start,end));
    f.setNow(f.booking(id).startsAt); f.system.recordUsage(f.user(1),id,'start');
    f.setNow(f.booking(id).startsAt+duration); f.system.recordUsage(f.user(1),id,'finish');
  }
  const rows=f.system.report(f.user(6),'2026-11').filter(r=>r.instrumentName==='Balanza analítica')
    .sort((a,b)=>a.userId-b.userId).map(({userId,usageHours,cancellationHours,totalHours})=>({userId,usageHours,cancellationHours,totalHours}));
  assert.deepEqual(rows,[
    {userId:2,usageHours:0.15,cancellationHours:0,totalHours:0.15},
    {userId:3,usageHours:1.01,cancellationHours:0,totalHours:1.01},
  ]);
});
test('Permisos: consulta no reserva; investigación no ve informes ni crea cuentas', t => {
  const f=fixture(t); assert.throws(() => f.system.createBooking(f.user(7),f.input()), /permiso/);
  assert.throws(() => f.system.report(f.user(2),'2026-11'), /permiso/);
  assert.throws(() => f.system.createExternal(f.user(2),{}), /permiso/);
});
test('Privacidad: catálogo sin identidad del investigador, con técnico asignado y permisos propios', t => {
  const f=fixture(t);
  for (const id of [1,2,3,4,5,6,7]) {
    const state=f.system.snapshot(f.user(id));
    assert.ok(state.bookings.length>0);
    for (const booking of state.bookings) {
      for (const field of ['userId','userName','company','purpose','technicianId','ownerRole','instrumentState','ownPurpose']) {
        assert.equal(field in booking,false,'El perfil '+state.user.role+' recibe '+field+' en una reserva');
      }
      assert.equal(booking.own,f.booking(booking.id).userId===id);
      assert.equal(booking.assignedToMe,f.booking(booking.id).technicianId===id);
      const technicianId=f.booking(booking.id).technicianId;
      assert.equal(booking.technicianName,technicianId===null?null:f.user(technicianId).name);
    }
    if (id!==1) assert.equal(state.users.length,0);
    assert.equal(JSON.stringify(state).includes('passwordHash'),false);
  }
});
test('Usuarios: alta externa utilizable y cambio de contrato que invalida sesiones', t => {
  const f=fixture(t), id=f.system.createExternal(f.user(1),{name:'Persona de prueba',email:'persona@emailex.es',company:'Laboratorio de prueba',password:'UnaClaveLarga2026!',contractStart:'2026-11-01',contractEnd:'2027-11-01'});
  const session=f.auth.login('persona@emailex.es','UnaClaveLarga2026!'); assert.equal(session.user.id,id);
  f.system.updateContract(f.user(1),id,{contractStart:'2026-11-01',contractEnd:'2027-11-01',active:true});
  assert.throws(() => f.auth.session(session.token), /Inicia sesión/);
});
test('Validación: campos ausentes y números inválidos son errores de dominio', t => {
  const f=fixture(t); assert.throws(() => f.system.createBooking(f.user(2),{...f.input(),instrumentId:NaN}), /identificador/);
  assert.throws(() => f.system.createIncident(f.user(2),1,undefined as unknown as string), /Descripción/);
  assert.throws(() => f.system.createBooking(f.user(2),{...f.input(),startsAt:undefined as unknown as string}), /formato/);
});
test('Uso real: cualquier técnico puede registrar inicio y fin en instrumentos autónomos y pasan al informe', t => {
  const f=fixture(t);
  const autonomous=f.system.createBooking(f.user(2),f.input(4,3,'10:00','12:00'));
  assert.equal(f.booking(autonomous).technicianId,null);
  assert.throws(() => f.system.recordUsage(f.user(2),autonomous,'start'), /permiso/);
  f.setNow(f.booking(autonomous).startsAt);
  // Aunque el técnico 4 tenga otra sesión supervisada en curso, puede registrar el uso autónomo.
  f.system.recordUsage(f.user(4),autonomous,'start');
  assert.equal(f.booking(autonomous).status,'en_uso');
  f.setNow(f.booking(autonomous).startsAt+HOUR);
  f.system.recordUsage(f.user(5),autonomous,'finish');
  assert.equal(f.booking(autonomous).status,'finalizada');
  const row=f.system.report(f.user(6),'2026-11').find(r => r.userId===2 && r.instrumentId===4);
  assert.equal(row?.usageHours,1);
});
test('HU11/HU16: marca desplazable solo para UCO (>7 días y operativo) y aísla los motivos propios', t => {
  const f=fixture(t);
  const mine=f.system.createBooking(f.user(2),{...f.input(4,3,'10:00','12:00'),purpose:'Análisis confidencial UCO'});
  const other=f.system.createBooking(f.user(3),{...f.input(4,3,'12:00','13:00'),purpose:'Fórmula secreta BioNova'});
  const ucoSnap=f.system.snapshot(f.user(2));
  assert.equal(ucoSnap.ownPurposes[mine],'Análisis confidencial UCO');
  assert.equal(ucoSnap.ownPurposes[other],undefined);
  assert.equal(ucoSnap.bookings.find(b => b.id===4)?.displaceableByUco,true);
  for (const id of [1,3,4,5,6,7]) assert.ok(f.system.snapshot(f.user(id)).bookings.every(b => !b.displaceableByUco));
  f.setNow(f.booking(4).startsAt-7*DAY);
  assert.equal(f.system.snapshot(f.user(2)).bookings.find(b => b.id===4)?.displaceableByUco,false);
  f.setNow(BASE);
  f.system.createIncident(f.user(4),1,'Avería que impide desplazar la reserva externa.');
  assert.equal(f.system.snapshot(f.user(2)).bookings.find(b => b.id===4)?.displaceableByUco,false);
});
test('HU17: registrar una incidencia avisa al resto del personal CICT sin auto-notificar al técnico', t => {
  const f=fixture(t);
  f.system.createIncident(f.user(4),4,'Fallo de calibración detectado por un técnico.');
  assert.equal(f.system.snapshot(f.user(4)).notifications.some(n => n.title==='Nueva incidencia registrada en el CICT'),false);
  for (const staffId of [1,5]) {
    const notices=f.system.snapshot(f.user(staffId)).notifications.filter(n => n.title==='Nueva incidencia registrada en el CICT');
    assert.equal(notices.length,1);
    assert.match(notices[0].message,/Balanza analítica.*BAL-004.*Sala 03/);
  }
});
test('HU19: las preferencias de alertas permiten desactivar y reactivar avisos de avería y reparación', t => {
  const f=fixture(t);
  f.system.setInstrumentStatusAlerts(f.user(2),false);
  const incId=f.system.createIncident(f.user(4),1,'Fallo de vacío en el microscopio electrónico.');
  assert.equal(f.system.snapshot(f.user(2)).notifications.some(n => n.title==='Una avería afecta a tu reserva'),false);
  assert.equal(f.system.snapshot(f.user(3)).notifications.some(n => n.title==='Una avería afecta a tu reserva'),true);
  f.system.resolveIncident(f.user(4),incId,'Bomba de vacío reparada y calibrada.');
  assert.equal(f.system.snapshot(f.user(2)).notifications.some(n => n.title==='Instrumento reparado'),false);
  f.system.setInstrumentStatusAlerts(f.user(2),true);
  f.system.createIncident(f.user(4),1,'Segunda anomalía tras reactivar las alertas.');
  assert.equal(f.system.snapshot(f.user(2)).notifications.some(n => n.title==='Una avería afecta a tu reserva'),true);
  assert.throws(() => f.system.setInstrumentStatusAlerts(f.user(2),'no' as unknown as boolean),/activar o desactivar/);
});
test('HU26: el contacto con el CICT valida campos, notifica a administración y es atómico', t => {
  const f=fixture(t);
  const id=f.system.sendContactMessage(f.user(7),{subject:'Duda sobre calibración',message:'Necesitamos confirmar el horario disponible la próxima semana.'});
  assert.ok(id>0);
  const notice=f.system.snapshot(f.user(1)).notifications.find(n => n.title==='Consulta de contacto · Duda sobre calibración');
  assert.match(notice?.message ?? '',/consulta@uco\.es[\s\S]*24 horas laborables/);
  assert.throws(() => f.system.sendContactMessage(f.user(2),{subject:'Hi',message:'Mensaje suficientemente largo.'}),/Asunto/);
  assert.throws(() => f.system.sendContactMessage(f.user(2),{subject:'Asunto válido',message:'Corto'}),/Mensaje/);
  assert.throws(() => f.system.sendContactMessage(f.user(8),{subject:'Asunto válido',message:'Intento con contrato caducado.'}),/contrato no está vigente/);
  const before=Number((f.db.prepare('SELECT COUNT(*) AS n FROM contact_messages').get() as {n:number}).n);
  f.db.exec("CREATE TRIGGER fallo_contacto BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT,'fallo simulado'); END");
  assert.throws(() => f.system.sendContactMessage(f.user(2),{subject:'Consulta atómica',message:'No debe guardarse si falla el aviso.'}),/fallo simulado/);
  assert.equal(Number((f.db.prepare('SELECT COUNT(*) AS n FROM contact_messages').get() as {n:number}).n),before);
});
