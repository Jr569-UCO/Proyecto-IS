import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { setTimeout } from 'node:timers/promises';
import { createApplication } from '../src/server.ts';
import { HOUR, parseLocalDateTime } from '../src/time.ts';

test('HTTP: sesión, formularios, permisos, recursos y exportación', async t => {
  const app=createApplication({databasePath:':memory:',now:()=>parseLocalDateTime('2026-11-24T09:00')});
  await new Promise<void>((resolve,reject) => { app.server.once('error',reject); app.server.listen(0,'127.0.0.1',resolve); });
  t.after(() => new Promise<void>(resolve => app.server.close(() => resolve())));
  const address=app.server.address() as {port:number}, base='http://127.0.0.1:'+address.port;
  let cookie='', csrf='';
  const call=(path:string,body?:unknown,headers:Record<string,string>={}) => fetch(base+path,{
    method:body===undefined?'GET':'POST',headers:{...(cookie?{Cookie:cookie}:{}),...(body===undefined?{}:{'Content-Type':'application/json','X-CSRF-Token':csrf}),...headers},
    body:body===undefined?undefined:JSON.stringify(body),
  });
  await t.test('Estado protegido y HTML público con política de contenido',async()=>{
    assert.equal((await call('/api/state')).status,401);
    const html=await call('/'); assert.equal(html.status,200);
    assert.match(html.headers.get('content-security-policy')!,/script-src 'self'/);
    assert.match(await html.text(),/lang="es"/);
  });
  await t.test('Login produce cookie HttpOnly y token CSRF',async()=>{
    const response=await call('/api/login',{email:'admin@uco.es',password:'Demo2026!'});
    assert.equal(response.status,200); assert.match(response.headers.get('set-cookie')!,/HttpOnly; SameSite=Strict/);
    cookie=response.headers.get('set-cookie')!.split(';')[0]; csrf=(await response.json()).csrf;
    assert.ok(csrf); assert.equal((await call('/api/state')).status,200);
  });
  await t.test('Mutaciones requieren CSRF y rechazan otro origen',async()=>{
    assert.equal((await call('/api/notifications/read',{}, {'X-CSRF-Token':'incorrecto'})).status,403);
    assert.equal((await call('/api/notifications/read',{}, {Origin:'https://otro.example.invalid'})).status,403);
  });
  await t.test('Se crea una reserva y el conflicto devuelve 409',async()=>{
    const payload={instrumentId:4,startsAt:'2026-11-27T10:00',endsAt:'2026-11-27T11:00',purpose:'Ensayo de extremo a extremo'};
    assert.equal((await call('/api/bookings',payload)).status,201);
    assert.equal((await call('/api/bookings',payload)).status,409);
  });
  await t.test('La API rechaza sábados y domingos sin crear reservas',async()=>{
    const before=(await(await call('/api/state')).json()).bookings.length;
    for (const day of ['2026-11-28','2026-11-29']) {
      for (const kind of ['experimento','mantenimiento']) {
        for (const path of ['/api/availability','/api/bookings']) {
          const response=await call(path,{instrumentId:4,kind,startsAt:day+'T10:00',endsAt:day+'T11:00',purpose:'Intento de reserva en fin de semana'});
          assert.equal(response.status,400);
          assert.match((await response.json()).error,/lunes a viernes/);
        }
      }
    }
    assert.equal((await(await call('/api/state')).json()).bookings.length,before);
  });
  await t.test('La API rechaza minutos en disponibilidad y reservas de experimento o mantenimiento',async()=>{
    const before=(await(await call('/api/state')).json()).bookings.length;
    for (const kind of ['experimento','mantenimiento']) {
      for (const path of ['/api/availability','/api/bookings']) {
        const response=await call(path,{instrumentId:4,kind,startsAt:'2026-11-30T09:12',endsAt:'2026-11-30T10:10',purpose:'Intento de reserva con minutos'});
        assert.equal(response.status,400);
        assert.match((await response.json()).error,/horas enteras/);
      }
    }
    assert.equal((await(await call('/api/state')).json()).bookings.length,before);
  });
  await t.test('El catálogo recibido por administración omite identidades y conserva las marcas de permisos',async()=>{
    const state=await(await call('/api/state')).json();
    assert.ok(state.bookings.length>0);
    for (const booking of state.bookings) {
      for (const field of ['userId','userName','company','purpose','technicianId','ownerRole','instrumentState','ownPurpose']) assert.equal(field in booking,false);
      assert.ok(booking.technicianName===null || typeof booking.technicianName==='string');
      assert.equal(typeof booking.own,'boolean');
      assert.equal(typeof booking.assignedToMe,'boolean');
    }
  });
  await t.test('Errores de validación son 400, no fallos internos',async()=>{
    assert.equal((await call('/api/bookings',{})).status,400);
    assert.equal((await call('/api/incidents',{instrumentId:4})).status,400);
    assert.equal((await call('/api/reports?month=incorrecto')).status,400);
  });
  await t.test('Preferencias de alertas de estado aceptan booleanos y rechazan valores inválidos',async()=>{
    const ok=await call('/api/notifications/preferences',{statusAlertsEnabled:false});
    assert.equal(ok.status,200);
    assert.equal((await ok.json()).statusAlertsEnabled,false);
    assert.equal((await call('/api/notifications/preferences',{statusAlertsEnabled:'invalid'})).status,400);
  });
  await t.test('Contacto con el CICT acepta mensajes válidos y rechaza entradas inválidas',async()=>{
    const created=await call('/api/contact',{subject:'Consulta HTTP',message:'Comprobando el envío de mensajes al CICT.'});
    assert.equal(created.status,201);
    assert.ok((await created.json()).id>0);
    assert.equal((await call('/api/contact',{subject:'No',message:'Corto'})).status,400);
  });
  await t.test('Los formularios conservan UTF-8 cuando los caracteres llegan entre fragmentos',async()=>{
    const description='Máquina con señal extraña 🔬 durante el ensayo';
    const payload=Buffer.from(JSON.stringify({instrumentId:4,description}));
    const cuts=['á','ñ','🔬'].map(character=>payload.indexOf(Buffer.from(character))+1).sort((a,b)=>a-b);
    const result=await new Promise<{status:number;body:string}>((resolve,reject)=>{
      const req=request(base+'/api/incidents',{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie,'X-CSRF-Token':csrf}},res=>{
        let body=''; res.setEncoding('utf8'); res.on('data',chunk=>body+=chunk);
        res.on('end',()=>resolve({status:res.statusCode!,body})); res.on('error',reject);
      });
      req.on('error',reject);
      void (async()=>{
        let start=0;
        for (const end of cuts) { req.write(payload.subarray(start,end)); start=end; await setTimeout(20); }
        req.end(payload.subarray(start));
      })().catch(reject);
    });
    assert.equal(result.status,201);
    const id=JSON.parse(result.body).id;
    const state=await(await call('/api/state')).json();
    assert.equal(state.incidents.find((incident:{id:number})=>incident.id===id)?.description,description);
  });
  await t.test('El lector JSON mantiene errores de formato y limita el cuerpo a 16384 bytes reales',async()=>{
    const send=(body:string,contentType='application/json')=>fetch(base+'/api/notifications/read',{
      method:'POST',headers:{Cookie:cookie,'Content-Type':contentType,'X-CSRF-Token':csrf},body,
    });
    assert.equal((await send('{}','text/plain')).status,415);
    assert.equal((await send('{')).status,400);
    assert.equal((await send('[]')).status,400);
    const json=JSON.stringify({padding:'é'.repeat(8000)});
    const atLimit=json+' '.repeat(16_384-Buffer.byteLength(json));
    assert.equal(Buffer.byteLength(atLimit),16_384);
    assert.equal((await send(atLimit)).status,200);
    assert.equal((await send(atLimit+' ')).status,413);
  });
  await t.test('CSV descargable; código y base de datos no son públicos',async()=>{
    const csv=await call('/api/reports.csv?month=2026-11'); assert.equal(csv.status,200);
    assert.match(csv.headers.get('content-disposition')!,/consumo-2026-11.csv/);
    assert.match(await csv.text(),/Microscopio electrónico/);
    for(const path of ['/src/server.ts','/data/prototipo.sqlite','/assets/../src/auth.ts','/docs/README.md','/docs/API.md']) assert.equal((await call(path)).status,404);
  });
  await t.test('React compilado, recursos locales y fuentes privadas',async()=>{
    const javascript=await call('/assets/app.js');
    assert.equal(javascript.status,200); assert.match(javascript.headers.get('content-type')!,/javascript/);
    const bundle=await javascript.text(); assert.ok(bundle.length>10_000); assert.doesNotMatch(bundle,/from ["']react/);
    const css=await call('/assets/styles.css'); assert.equal(css.status,200); assert.match(css.headers.get('content-type')!,/css/);
    for (const path of ['/assets/ui.js','/assets/views.js','/public/app.tsx','/node_modules/react/package.json']) assert.equal((await call(path)).status,404);
    const logo=await call('/assets/uco-logo.png'); assert.equal(logo.status,200); assert.equal(logo.headers.get('content-type'),'image/png');
    assert.deepEqual([...new Uint8Array(await logo.arrayBuffer()).slice(0,8)],[137,80,78,71,13,10,26,10]);
  });
  await t.test('Logout invalida la sesión',async()=>{
    assert.equal((await call('/api/logout',{})).status,200); assert.equal((await call('/api/state')).status,401);
  });
});

test('HTTP: cerrar sesión sigue disponible al perder acceso a la cuenta', async t => {
  for (const reason of ['contrato vencido', 'cuenta desactivada']) {
    await t.test(reason, async t => {
      let now = parseLocalDateTime('2026-11-24T09:00');
      const app = createApplication({ databasePath: ':memory:', now: () => now });
      app.db.prepare('UPDATE users SET contractEnd = ? WHERE id = 3').run(now + HOUR);
      await new Promise<void>((resolve, reject) => { app.server.once('error', reject); app.server.listen(0, '127.0.0.1', resolve); });
      t.after(() => new Promise<void>(resolve => app.server.close(() => resolve())));
      const base = 'http://127.0.0.1:' + (app.server.address() as { port: number }).port;
      const login = await fetch(base + '/api/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'externa@emailex.es', password: 'Demo2026!' }),
      });
      assert.equal(login.status, 200);
      const cookie = login.headers.get('set-cookie')!.split(';')[0];
      const { csrf } = await login.json();
      const post = (path: string, headers: Record<string, string> = {}) => fetch(base + path, {
        method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, ...headers }, body: '{}',
      });
      if (reason === 'cuenta desactivada') app.db.prepare('UPDATE users SET active = 0 WHERE id = 3').run();
      else now += 2 * HOUR;
      const state = () => fetch(base + '/api/state', { headers: { Cookie: cookie } });
      assert.equal((await state()).status, 403);
      assert.equal((await post('/api/notifications/read')).status, 403);
      assert.throws(() => app.auth.session(cookie.slice('cict_session='.length)), /contrato no está vigente|cuenta está desactivada/);
      assert.equal((await post('/api/logout', { 'X-CSRF-Token': 'incorrecto' })).status, 403);
      assert.equal((await post('/api/logout', { Origin: 'https://otro.example.invalid' })).status, 403);
      assert.equal((app.db.prepare('SELECT COUNT(*) AS count FROM sessions').get() as { count: number }).count, 1);
      const logout = await post('/api/logout');
      assert.equal(logout.status, 200);
      assert.match(logout.headers.get('set-cookie')!, /^cict_session=; HttpOnly; SameSite=Strict; Path=\/; Max-Age=0$/);
      assert.equal((await state()).status, 401);
      assert.equal((await post('/api/logout')).status, 401);
      assert.equal((app.db.prepare('SELECT COUNT(*) AS count FROM sessions').get() as { count: number }).count, 0);
      const nextLogin = await fetch(base + '/api/login', {
        method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@uco.es', password: 'Demo2026!' }),
      });
      assert.equal(nextLogin.status, 200);
      const nextCookie = nextLogin.headers.get('set-cookie')!.split(';')[0];
      assert.equal((await fetch(base + '/api/state', { headers: { Cookie: nextCookie } })).status, 200);
    });
  }
});
