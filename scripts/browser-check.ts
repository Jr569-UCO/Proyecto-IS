/** Revisión real en Firefox vía WebDriver BiDi, sin instalar bibliotecas. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApplication } from '../src/server.ts';
import { HOUR, parseLocalDateTime } from '../src/time.ts';

test('Navegador: acceso, pantallas, formularios, permisos y móvil', async t => {
  let controlledClock: { server: number; local: number } | null = { server: parseLocalDateTime('2026-12-10T09:00'), local: performance.now() };
  const now = () => controlledClock ? controlledClock.server + performance.now() - controlledClock.local : Date.now();
  const app = createApplication({ databasePath: ':memory:', now });
  let stateRequests = 0, reportRequests = 0;
  app.server.on('request', request => {
    if (request.url === '/api/state') stateRequests++;
    if (request.url?.startsWith('/api/reports?')) reportRequests++;
  });
  await new Promise<void>((done, reject) => { app.server.once('error', reject); app.server.listen(0, '127.0.0.1', done); });
  t.after(() => new Promise<void>(done => { app.server.closeAllConnections(); app.server.close(() => done()); }));
  const address = app.server.address() as { port: number };
  const ws = new WebSocket(process.env.BIDI_URL ?? 'ws://127.0.0.1:9223/session');
  await new Promise<void>((done, reject) => { ws.addEventListener('open', () => done(), { once: true }); ws.addEventListener('error', reject, { once: true }); });
  let sessionCreated = false;
  t.after(async () => {
    try { if (sessionCreated && ws.readyState === WebSocket.OPEN) await send('session.end'); }
    finally { ws.close(); }
  });
  let sequence = 0;
  const pending = new Map<number, { resolve: (value: any) => void; reject: (reason: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  const browserErrors: string[] = [];
  ws.addEventListener('message', event => {
    const message = JSON.parse(String(event.data));
    if (message.method === 'log.entryAdded' && message.params.level === 'error') browserErrors.push(message.params.text);
    const handler = pending.get(message.id);
    if (!handler) return;
    clearTimeout(handler.timer); pending.delete(message.id);
    if (message.type === 'error') { console.error('BiDi:', message.error, message.message); handler.reject(new Error(message.error + ': ' + message.message)); }
    else handler.resolve(message.result);
  });
  const send = (method: string, params: object = {}): Promise<any> => new Promise((resolve, reject) => {
    if (ws.readyState !== WebSocket.OPEN) { reject(new Error('El navegador ha cerrado la conexión.')); return; }
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('Tiempo agotado: ' + method)); }, 45_000);
    pending.set(id, { resolve, reject, timer }); ws.send(JSON.stringify({ id, method, params }));
  });
  await send('session.new', { capabilities: { alwaysMatch: { browserName: 'firefox' } } });
  sessionCreated = true;
  await send('session.subscribe', { events: ['log.entryAdded'] });
  const { context } = await send('browsingContext.create', { type: 'tab' });
  const evaluate = async (expression: string): Promise<any> => {
    const result = await send('script.evaluate', { expression: '(async()=>JSON.stringify(await (' + expression + ')))()', target: { context }, awaitPromise: true });
    if (result.type === 'exception') throw new Error(result.exceptionDetails.text);
    return result.result.value === undefined ? undefined : JSON.parse(result.result.value);
  };
  const wait = async (condition: string, attempts = 100) => evaluate('(async()=>{for(let n=0;n<' + attempts + ';n++){if(' + condition + ')return true;await new Promise(r=>setTimeout(r,70))}throw new Error(' + JSON.stringify('No se cumplió: ' + condition) + ')})()');
  const click = async (selector: string) => evaluate('(()=>{const x=document.querySelector(' + JSON.stringify(selector) + ');if(!x)throw new Error("Elemento ausente");x.click();return true})()');
  const fill = async (selector: string, value: string) => evaluate('(()=>{const x=document.querySelector(' + JSON.stringify(selector) + ');(Object.getOwnPropertyDescriptor(x instanceof HTMLSelectElement?HTMLSelectElement.prototype:x instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,"value").set).call(x,' + JSON.stringify(value) + ');x.dispatchEvent(new Event("input",{bubbles:true}));x.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  const go = async (page: string) => {
    await evaluate('(()=>{location.hash=' + JSON.stringify(page) + ';return true})()');
    await wait(page==='inbox'
      ? 'document.querySelector(".breadcrumb strong")?.textContent === "Notificaciones"'
      : '!!document.querySelector(' + JSON.stringify('a[href="#' + page + '"].active') + ')');
  };
  const folder = process.env.BROWSER_CAPTURE_DIR ? resolve(process.env.BROWSER_CAPTURE_DIR) : fileURLToPath(new URL('../docs/capturas/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  const capture = async (name: string) => {
    const pointer = await evaluate('({x:innerWidth-1,y:1})');
    await send('input.performActions',{context,actions:[{type:'pointer',id:'ui-pointer',parameters:{pointerType:'mouse'},actions:[{type:'pointerMove',...pointer}]}]});
    await evaluate('new Promise(resolve=>setTimeout(resolve,200))');
    const result = await send('browsingContext.captureScreenshot', { context, origin: 'viewport', format: { type: 'image/png' } });
    writeFileSync(join(folder, name + '.png'), Buffer.from(result.data, 'base64'));
  };
  await send('browsingContext.setViewport', { context, viewport: { width: 1440, height: 1080 }, devicePixelRatio: 1 });
  await send('browsingContext.navigate', { context, url: 'http://127.0.0.1:' + address.port, wait: 'complete' });
  await wait('!!document.querySelector("#login-form")');
  assert.equal(await evaluate('document.querySelector("#login-title").textContent'), 'Acceso al SG-CICT');
  assert.equal(await evaluate('document.querySelector(".login-story")'), null, 'El acceso no incluye una columna promocional.');
  const favicon = await evaluate('(async()=>{const image=new Image();image.src=document.querySelector(\'link[rel="icon"]\').href;await image.decode();return {width:image.naturalWidth,height:image.naturalHeight,url:image.src}})()');
  assert.equal(favicon.width,64); assert.equal(favicon.height,64); assert.match(favicon.url,/favicon\.svg\?v=uco-2/);
  await wait('document.querySelector(".login-brand img")?.naturalWidth > 0'); await capture('01-acceso');
  for (const width of [320,390,760]) {
    await send('browsingContext.setViewport',{context,viewport:{width,height:844},devicePixelRatio:1});
    const loginLayout=await evaluate('(()=>{const card=document.querySelector(".login-panel").getBoundingClientRect();return {width:innerWidth,scroll:document.documentElement.scrollWidth,left:card.left,right:card.right,glass:getComputedStyle(document.querySelector(".login-panel")).backdropFilter}})()');
    assert.ok(loginLayout.scroll<=loginLayout.width && loginLayout.left>=0 && loginLayout.right<=width,'El acceso debe caber a '+width+' px.');
    assert.match(loginLayout.glass,/blur/);
  }
  await send('browsingContext.setViewport',{context,viewport:{width:1440,height:1080},devicePixelRatio:1});
  await fill('#email', 'admin@uco.es'); await fill('#password', 'Demo2026!');
  await click('#login-form button[type="submit"]'); await wait('!!document.querySelector(".workspace")');
  const rolePlacement = await evaluate('(()=>{const role=document.querySelector(".profile-role"),sidebar=document.querySelector(".sidebar").getBoundingClientRect(),rect=role.getBoundingClientRect();return {text:role.textContent,left:rect.left,right:rect.right,sidebarRight:sidebar.right,inHeader:!!document.querySelector(".topbar .profile-role")}})()');
  assert.equal(rolePlacement.text,'Administración');
  assert.ok(rolePlacement.left>=0 && rolePlacement.right<=rolePlacement.sidebarRight && !rolePlacement.inHeader,'El rol debe estar dentro de la barra izquierda.');
  await wait('document.querySelector(".sidebar .brand img")?.naturalWidth > 0'); await capture('02-panel');
  const control=await evaluate('(()=>{const r=document.querySelector(\'[data-action="book"]\').getBoundingClientRect();return {x:Math.floor(r.x+r.width/2),y:Math.floor(r.y+r.height/2)}})()');
  await send('input.performActions',{context,actions:[{type:'pointer',id:'ui-pointer',parameters:{pointerType:'mouse'},actions:[{type:'pointerMove',...control}]}]});
  await wait('getComputedStyle(document.querySelector(\'[data-action="book"]\')).transform!=="none"');
  assert.notEqual(await evaluate('getComputedStyle(document.querySelector(\'[data-action="book"]\')).boxShadow'),'none','Las acciones muestran feedback al pasar el puntero.');
  assert.match(await evaluate('getComputedStyle(document.querySelector(".topbar")).backdropFilter'),/blur/);
  assert.equal(await evaluate('document.querySelectorAll(".stat-card").length'), 4);
  await go('catalog'); await wait('document.querySelectorAll(".instrument-card").length===6');
  assert.equal(await evaluate('document.querySelectorAll(\'.instrument-card [data-action="maintenance"]\').length'),6,'El personal técnico y administración pueden reservar mantenimiento desde cada instrumento.');
  await evaluate('document.querySelector(".skip-link").focus()');
  await send('input.performActions', { context, actions: [{ type: 'key', id: 'keyboard', actions: [{ type: 'keyDown', value: '\uE007' }, { type: 'keyUp', value: '\uE007' }] }] });
  await wait('document.activeElement?.id === "main"');
  assert.equal(await evaluate('location.hash'), '#catalog', 'Saltar al contenido con Enter conserva la sección actual.');
  assert.equal(await evaluate('document.querySelector(".breadcrumb strong").textContent'), 'Instrumentos');
  assert.ok(await evaluate('!!document.querySelector("#catalog-search")'));
  await evaluate('document.querySelector("#catalog-search").focus()');
  await fill('#catalog-search', 'balanza'); assert.equal(await evaluate('document.querySelectorAll(".instrument-card").length'), 1);
  assert.equal(await evaluate('document.activeElement.id'), 'catalog-search', 'La búsqueda conserva el foco al actualizar los componentes.');
  await fill('#catalog-search', ''); await capture('03-catalogo');
  await click('[data-action="book"][data-id="4"]'); await wait('document.querySelector("#modal")?.open');
  assert.equal(await evaluate('document.querySelectorAll("#operation-form input[type=time]").length'), 0);
  assert.deepEqual(await evaluate('[...document.querySelector("#start-time").options].map(option=>option.value)'), ['08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00']);
  await fill('#start-time', '19:00');
  assert.equal(await evaluate('document.querySelector("#end-time").value'), '20:00');
  assert.deepEqual(await evaluate('[...document.querySelector("#end-time").options].map(option=>option.value)'), ['20:00']);
  await fill('#start-time', '08:00');
  assert.equal(await evaluate('document.querySelector("#end-time").options[0].value'), '09:00');
  await fill('#end-time', '09:00'); await fill('#start-time', '10:00');
  assert.equal(await evaluate('document.querySelector("#end-time").value'), '11:00');
  await fill('#end-time', '12:00'); await fill('#start-time', '09:00');
  assert.equal(await evaluate('document.querySelector("#end-time").value'), '12:00');
  await fill('#start-time', '10:00'); await fill('#end-time', '11:00');
  await fill('#purpose', 'Reserva creada desde la verificación del navegador');
  await fill('#booking-date', '2026-12-12');
  assert.equal(await evaluate('document.querySelector("#booking-date").checkValidity()'),false);
  assert.match(await evaluate('document.querySelector("#booking-date-error").textContent'),/lunes a viernes/);
  await fill('#booking-date', '2026-12-13');
  assert.equal(await evaluate('document.querySelector("#booking-date").checkValidity()'),false);
  await fill('#booking-date', '2026-12-11');
  assert.equal(await evaluate('document.querySelector("#booking-date").checkValidity()'),true);
  await capture('06-reserva');
  await click('[data-action="availability"]'); await wait('!!document.querySelector(".availability.success")');
  await fill('#purpose', 'Reserva creada desde React con el motivo actualizado');
  assert.equal(await evaluate('document.querySelector("#availability-result").textContent'), '', 'Cambiar datos invalida la disponibilidad comprobada.');
  await click('#operation-form button[type="submit"]'); await wait('!document.querySelector("#modal")?.open');
  const id = await evaluate('(async()=>{const s=await(await fetch("/api/state")).json();return Math.max(...s.bookings.filter(b=>b.own).map(b=>b.id))})()');
  await go('bookings'); await wait('!!document.querySelector(' + JSON.stringify('[data-action="cancel"][data-id="' + id + '"]') + ')');
  assert.equal(await evaluate('document.querySelector("#page h1").textContent'), 'Catálogo de reservas');
  assert.equal(await evaluate('document.querySelector(\'nav a[href="#bookings"]\').textContent.trim()'), 'Catálogo de reservas');
  const catalogue = await evaluate('(async()=>{const s=await(await fetch("/api/state")).json();return {text:document.querySelector("#page").textContent,names:s.users.filter(user=>["uco","externo"].includes(user.role)).map(user=>user.name),technicians:s.users.filter(user=>user.role==="tecnico").map(user=>user.name),bookings:s.bookings}})()');
  assert.ok(catalogue.names.every((name: string)=>!catalogue.text.includes(name)));
  for (const booking of catalogue.bookings) {
    for (const field of ['userId','userName','company','purpose','technicianId']) assert.equal(field in booking,false);
    assert.ok(booking.technicianName===null || catalogue.technicians.includes(booking.technicianName));
  }
  assert.ok(catalogue.text.includes('Técnico asignado') && catalogue.text.includes('No requiere técnico'));
  await capture('08-catalogo-reservas');
  await click('[data-action="cancel"][data-id="' + id + '"]'); await click('#operation-form button[type="submit"]'); await wait('!document.querySelector("#modal")?.open');
  await go('incidents'); await click('[data-action="incident"]'); await fill('#incident-instrument', '4');
  await fill('#description', 'Prueba visual: el sensor de la balanza no responde correctamente.');
  await click('#operation-form button[type="submit"]'); await wait('!document.querySelector("#modal")?.open');
  const incidentId = await evaluate('(async()=>{const s=await(await fetch("/api/state")).json();return Math.max(...s.incidents.map(i=>i.id))})()');
  await capture('12-incidencias');
  await click('[data-action="resolve"][data-id="' + incidentId + '"]');
  await fill('#resolution', 'Sensor sustituido y lectura de control verificada correctamente.');
  await click('#operation-form button[type="submit"]'); await wait('!document.querySelector("#modal")?.open');
  assert.ok(await evaluate('document.querySelector("#page").textContent.includes("Resuelta")'));
  await go('users'); await click('[data-action="user"]');
  await capture('13-alta-externa');
  for (const [selector,value] of [['#user-name','Persona <img src=x onerror=alert(1)> de prueba visual'],['#user-email','visual@emailex.es'],['#company','Laboratorio de demostración'],['#user-password','PruebaVisual2026!']]) await fill(selector,value);
  await click('#operation-form button[type="submit"]'); await wait('!document.querySelector("#modal")?.open');
  await wait('document.querySelector("#page").textContent.includes("visual@emailex.es")');
  assert.ok(await evaluate('document.querySelector("#page").textContent.includes("<img src=x onerror=alert(1)>")'));
  assert.equal(await evaluate('document.querySelectorAll("#page img").length'), 0, 'React debe representar el contenido introducido como texto.');
  await go('reports'); await wait('!!document.querySelector("#report-month")');
  // También funciona el primer día del mes, cuando las sesiones de ejemplo están en el anterior.
  const reportMonth = await evaluate('(async()=>{const s=await(await fetch("/api/state")).json();const b=s.bookings.find(b=>b.status==="finalizada");return new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Madrid",year:"numeric",month:"2-digit"}).format(b.actualStart)})()');
  await fill('#report-month', reportMonth);
  await evaluate('(()=>{document.querySelector("#report-month").dispatchEvent(new Event("change",{bubbles:true}));return true})()');
  await wait('!!document.querySelector("tbody tr")'); await capture('04-informes');
  // HU23/HU24: tarifas, emisión y descarga de una factura de un mes cerrado.
  await fill('#report-month','2026-11');
  await wait('!!document.querySelector(\'[data-action="generate-invoice"][data-client-id="2"]\')');
  await evaluate('(()=>{document.querySelector(".accounting-rates").open=true;return true})()');
  await fill('#rate-5','123.45');
  await evaluate('(()=>{document.querySelector("#rate-5").closest("form").requestSubmit();return true})()');
  await wait('!!document.querySelector("#rate-5") && !document.querySelector(".accounting-panel").getAttribute("aria-busy").includes("true")');
  await click('[data-action="generate-invoice"][data-client-id="2"]');
  await wait('document.querySelector(".accounting-panel")?.textContent.includes("FAC-202611-")');
  const invoiceDocument=await evaluate('(async()=>{const overview=await(await fetch("/api/accounting?month=2026-11")).json();const invoice=overview.documents.find(d=>d.kind==="factura"&&d.customer?.id===2);const response=await fetch("/api/documents/"+invoice.id+".pdf");return {invoice,type:response.headers.get("content-type"),signature:new TextDecoder().decode((await response.arrayBuffer()).slice(0,5))}})()');
  assert.equal(invoiceDocument.type,'application/pdf');assert.equal(invoiceDocument.signature,'%PDF-');
  assert.equal(invoiceDocument.invoice.totalCents,22591,'1,83 horas de uso del difractómetro a 123,45 €/h.');
  await evaluate('(()=>{document.querySelector(".accounting-rates").open=false;document.querySelector(".accounting-panel").scrollIntoView({block:"start"});return true})()');
  await capture('10-facturacion-archivo');
  await go('overview');await go('reports');
  await wait('document.querySelector(".accounting-panel")?.textContent.includes('+JSON.stringify(invoiceDocument.invoice.number)+')');
  assert.ok(await evaluate('!!document.querySelector(\'a[href="/api/documents/'+invoiceDocument.invoice.id+'.pdf"]\')'),'El documento sigue disponible al volver a contabilidad.');
  await fill('#report-month',reportMonth);
  await go('guide'); await wait('document.querySelectorAll(".guide-card").length===8');
  await capture('14-documentacion');
  assert.equal(await evaluate('(async()=> (await fetch("/docs/API.md")).status)()'), 200);
  await go('contact'); await capture('15-contacto');
  await go('overview'); await send('browsingContext.setViewport', { context, viewport: { width: 390, height: 844 }, devicePixelRatio: 1 });
  await wait('document.querySelector(".sidebar").getBoundingClientRect().right <= 1');
  await evaluate('(()=>{document.querySelector("#toast").className="";return true})()');
  await wait('Number(getComputedStyle(document.querySelector("#toast")).opacity) < 0.01');
  const layout = await evaluate('({width:innerWidth,scroll:document.documentElement.scrollWidth,wide:[...document.querySelectorAll("body *")].map(x=>({tag:x.tagName,cls:x.className,right:x.getBoundingClientRect().right,width:x.getBoundingClientRect().width})).filter(x=>x.right>innerWidth+1&&x.width>0).slice(0,12)})');
  assert.ok(layout.scroll<=layout.width, JSON.stringify(layout));
  await capture('05-movil');
  await click('[data-action="book"]'); await wait('document.querySelector("#modal")?.open');
  const timeFields = await evaluate('[...document.querySelectorAll(".time-select select")].map(field=>({left:field.getBoundingClientRect().left,right:field.getBoundingClientRect().right,width:field.getBoundingClientRect().width}))');
  assert.equal(timeFields.length, 2);
  assert.ok(timeFields.every((field: {left:number;right:number;width:number})=>field.left>=0 && field.right<=390 && field.width>0), JSON.stringify(timeFields));
  assert.ok(await evaluate('document.querySelector("#modal").scrollWidth<=document.querySelector("#modal").clientWidth'));
  await capture('07-reserva-movil'); await click('[data-action="close-dialog"]');
  await click('[data-action="menu"]'); assert.ok(await evaluate('document.querySelector(".workspace").classList.contains("sidebar-open")'));
  assert.ok(await evaluate('document.querySelector(".workspace-main").inert'), 'El menú móvil aísla el contenido de fondo.');
  await click('nav a[href="#overview"]');
  await wait('!document.querySelector(".workspace").classList.contains("sidebar-open") && !document.querySelector(".workspace-main").inert');
  assert.equal(await evaluate('location.hash'), '#overview', 'Seleccionar la sección activa cierra el menú a 390 px.');
  await click('[data-action="menu"]');
  await click('.sidebar-close');
  assert.ok(await evaluate('!document.querySelector(".workspace-main").inert'));
  await click('[data-action="logout"]'); await wait('!!document.querySelector("#login-form")');
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'), 'El acceso móvil no debe desbordarse horizontalmente.');
  await fill('#email', 'uco@uco.es'); await fill('#password', 'Demo2026!');
  await click('#login-form button[type="submit"]'); await wait('!!document.querySelector(".workspace")');
  assert.equal(await evaluate('document.querySelector(' + JSON.stringify('nav a[href="#users"]') + ')===null'), true);
  assert.equal(await evaluate('document.querySelector(' + JSON.stringify('nav a[href="#reports"]') + ')===null'), true);
  await go('bookings');
  assert.equal(await evaluate('document.querySelector("#page h1").textContent'), 'Catálogo de reservas');
  const researcherCatalogue = await evaluate('document.querySelector("#page").textContent');
  assert.ok(catalogue.names.every((name: string)=>!researcherCatalogue.includes(name)));
  assert.ok(catalogue.technicians.every((name: string)=>researcherCatalogue.includes(name)));
  assert.equal(await evaluate('document.querySelector(\'[data-action="maintenance"]\')'),null);

  // HU13: un externo reserva con más de siete días; UCO ocupa la misma franja y recibe el aviso el externo.
  await click('[data-action="logout"]'); await wait('!!document.querySelector("#login-form")');
  await fill('#email','externa@emailex.es'); await fill('#password','Demo2026!');
  await click('#login-form button[type="submit"]'); await wait('!!document.querySelector(".workspace")');
  await go('catalog');
  await click('[data-action="book"][data-id="4"]'); await wait('document.querySelector("#modal")?.open');
  await fill('#booking-date','2026-12-22'); await fill('#purpose','Reserva externa para comprobar la prioridad UCO');
  await click('#operation-form button[type="submit"]'); await wait('!document.querySelector("#modal")?.open');
  const displacedId=await evaluate('(async()=>{const s=await(await fetch("/api/state")).json();return Math.max(...s.bookings.filter(b=>b.own).map(b=>b.id))})()');
  await click('[data-action="logout"]'); await wait('!!document.querySelector("#login-form")');
  await fill('#email','uco@uco.es'); await fill('#password','Demo2026!');
  await click('#login-form button[type="submit"]'); await wait('!!document.querySelector(".workspace")');
  await go('catalog');
  await click('[data-action="book"][data-id="4"]'); await wait('document.querySelector("#modal")?.open');
  await fill('#booking-date','2026-12-22'); await fill('#purpose','Reserva UCO coincidente con una reserva externa');
  await click('[data-action="availability"]'); await wait('document.querySelector("#availability-result")?.textContent.includes("prioridad UCO")');
  await click('#operation-form button[type="submit"]'); await wait('!document.querySelector("#modal")?.open');
  await click('[data-action="logout"]'); await wait('!!document.querySelector("#login-form")');
  await fill('#email','externa@emailex.es'); await fill('#password','Demo2026!');
  await click('#login-form button[type="submit"]'); await wait('!!document.querySelector(".workspace")');
  await go('inbox');
  const externalNotice=await evaluate('(async()=>{const s=await(await fetch("/api/state")).json();return {text:document.querySelector("#page").textContent,bookings:s.bookings}})()');
  assert.match(externalNotice.text,/Has perdido la reserva/); assert.match(externalNotice.text,/Revisa tu email/);
  assert.equal(externalNotice.bookings.find((b:{id:number})=>b.id===displacedId).status,'desplazada');
  await capture('16-notificaciones');

  // HU21: el técnico reserva mantenimiento desde el instrumento, incluso si está averiado.
  await click('[data-action="logout"]'); await wait('!!document.querySelector("#login-form")');
  await fill('#email','tecnico@uco.es'); await fill('#password','Demo2026!');
  await click('#login-form button[type="submit"]'); await wait('!!document.querySelector(".workspace")');
  await go('overview');
  await click('[data-action="maintenance"]'); await wait('document.querySelector("#modal")?.open');
  assert.equal(await evaluate('document.querySelector("#dialog-title").textContent'),'Programar un mantenimiento');
  await click('[data-action="close-dialog"]');
  await go('catalog');
  assert.equal(await evaluate('document.querySelectorAll(\'.instrument-card [data-action="maintenance"]\').length'),6);
  await click('[data-action="maintenance"][data-id="6"]'); await wait('document.querySelector("#modal")?.open');
  assert.equal(await evaluate('document.querySelector("#instrumentId").value'),'6');
  assert.equal(await evaluate('document.querySelector(\'input[name="kind"]\').value'),'mantenimiento');
  await fill('#booking-date','2026-12-23'); await fill('#purpose','Mantenimiento preventivo reservado por el técnico');
  await click('[data-action="availability"]'); await wait('!!document.querySelector(".availability.success")');
  await click('#operation-form button[type="submit"]'); await wait('!document.querySelector("#modal")?.open');
  await go('bookings');
  const maintenanceBooking=await evaluate('(async()=>{const s=await(await fetch("/api/state")).json();return s.bookings.find(b=>b.own&&b.kind==="mantenimiento"&&b.instrumentId===6)})()');
  assert.ok(maintenanceBooking?.assignedToMe); assert.equal(maintenanceBooking.technicianName,'Lucía Torres');
  assert.ok(await evaluate('document.querySelector("#page").textContent.includes("Mantenimiento")'));
  await capture('09-mantenimiento-tecnico');
  await click('[data-action="logout"]'); await wait('!!document.querySelector("#login-form")');
  await fill('#email','caducado@emailex.es'); await fill('#password','Demo2026!'); await click('#login-form button[type="submit"]');
  await wait('document.querySelector("#login-error").textContent.includes("no está vigente")');
  await fill('#email', 'admin@uco.es'); await fill('#password', 'Demo2026!');
  await click('#login-form button[type="submit"]'); await wait('!!document.querySelector(".workspace")');
  const titles: Record<string,string> = {overview:'Vista general',catalog:'Instrumentos',bookings:'Catálogo de reservas',incidents:'Incidencias',reports:'Informes de consumo',users:'Usuarios y contratos',guide:'Guía del prototipo',contact:'Contacto',inbox:'Notificaciones'};
  for (const width of [320,390,760,1024,1440]) {
    await send('browsingContext.setViewport', {context,viewport:{width,height:900},devicePixelRatio:1});
    for (const [page,title] of Object.entries(titles)) {
      await evaluate('(()=>{location.hash='+JSON.stringify(page)+';return true})()');
      await wait('document.querySelector(".breadcrumb strong").textContent==='+JSON.stringify(title));
      await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
      assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'), page+' no debe desbordarse a '+width+' px.');
      if (width<=760) {
        const small = await evaluate('[...document.querySelectorAll("button,a.button,.text-link,.stat-link,select,textarea,input:not([type=hidden]):not([type=checkbox])")].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>0&&r.left<innerWidth&&(r.width<43.9||r.height<43.9)}).map(e=>({tag:e.tagName,cls:e.className,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}))');
        assert.deepEqual(small,[],page+' necesita controles táctiles suficientes a '+width+' px.');
      }
    }
  }
  // El servidor y la interfaz avanzan juntos desde una franja conocida. La BD
  // temporal permite reproducir el cambio de hora sin esperar al reloj real.
  await click('[data-action="logout"]'); await wait('!!document.querySelector("#login-form")');
  const slotStart = parseLocalDateTime('2026-12-10T10:00');
  app.db.prepare('UPDATE users SET contractStart=?,contractEnd=?').run(slotStart - 365 * 24 * HOUR, slotStart + 365 * 24 * HOUR);
  app.db.exec('DELETE FROM bookings');
  const timedBooking = Number(app.db.prepare("INSERT INTO bookings (userId,instrumentId,technicianId,startsAt,endsAt,status,kind,purpose,createdAt) VALUES (2,4,4,?,?,'confirmada','experimento','Reserva del reloj de regresión',?)")
    .run(slotStart, slotStart + HOUR, slotStart - HOUR).lastInsertRowid);
  controlledClock = { server: slotStart - 3_000, local: performance.now() };
  await fill('#email', 'admin@uco.es'); await fill('#password', 'Demo2026!');
  await click('#login-form button[type="submit"]'); await wait('!!document.querySelector(".workspace")');
  await go('bookings');
  const startSelector = '[data-action="start"][data-id="' + timedBooking + '"]';
  assert.equal(await evaluate('document.querySelector(' + JSON.stringify(startSelector) + ')'), null, 'La franja todavía no ha comenzado.');
  const beforeTickRequests = stateRequests;
  await wait('!!document.querySelector(' + JSON.stringify(startSelector) + ')');
  assert.equal(stateRequests, beforeTickRequests, 'El botón aparece al llegar la hora sin recarga, interacción ni petición de estado.');
  await click(startSelector); await wait('document.querySelector("#modal")?.open');
  await click('#operation-form button[type="submit"]'); await wait('!document.querySelector("#modal")?.open');
  await wait('!!document.querySelector(' + JSON.stringify('[data-action="finish"][data-id="' + timedBooking + '"]') + ')');

  // El sondeo recibe cambios de otra sesión sin cerrar ni reiniciar un borrador.
  await click('[data-action="book"]'); await wait('document.querySelector("#modal")?.open');
  const draft = 'Este borrador y su foco sobreviven al reloj y a la sincronización';
  await fill('#purpose', draft);
  await evaluate('document.querySelector("#purpose").focus()');
  const polledName = 'Balanza actualizada mediante sondeo';
  const instrumentOption = JSON.stringify('#instrumentId option[value="4"]');
  app.db.prepare('UPDATE instruments SET name=? WHERE id=4').run(polledName);
  await wait('document.querySelector(' + instrumentOption + ')?.textContent.includes(' + JSON.stringify(polledName) + ')', 500);
  assert.deepEqual(await evaluate('({open:document.querySelector("#modal")?.open,value:document.querySelector("#purpose")?.value,focus:document.activeElement?.id})'), { open: true, value: draft, focus: 'purpose' }, 'Los ticks y el sondeo conservan el diálogo, el borrador y el foco.');

  const { context: otherTab } = await send('browsingContext.create', { type: 'tab' });
  await send('browsingContext.activate', { context: otherTab });
  await wait('document.visibilityState === "hidden"');
  const focusedName = 'Balanza actualizada al volver a la pestaña';
  app.db.prepare('UPDATE instruments SET name=? WHERE id=4').run(focusedName);
  await evaluate('new Promise(resolve=>setTimeout(resolve,1100))');
  const beforeFocusRequests = stateRequests;
  await send('browsingContext.activate', { context });
  await wait('document.visibilityState === "visible" && document.querySelector(' + instrumentOption + ')?.textContent.includes(' + JSON.stringify(focusedName) + ')');
  assert.equal(stateRequests, beforeFocusRequests + 1, 'Visibilidad y foco simultáneos se agrupan en una sola lectura.');
  assert.deepEqual(await evaluate('({open:document.querySelector("#modal")?.open,value:document.querySelector("#purpose")?.value,focus:document.activeElement?.id})'), { open: true, value: draft, focus: 'purpose' });
  await send('browsingContext.close', { context: otherTab });
  await click('[data-action="close-dialog"]');
  await go('reports'); await wait('!!document.querySelector("#report-month") && !document.querySelector("#page").textContent.includes("Cargando informe…")');
  // Esperamos una respuesta real y después varios ticks: el reloj no debe
  // invalidar ni volver a descargar el informe cada segundo.
  const beforeReportTicks = reportRequests;
  await evaluate('new Promise(resolve=>setTimeout(resolve,2200))');
  assert.equal(reportRequests, beforeReportTicks, 'Los ticks del reloj no vuelven a solicitar /api/reports.');

  await click('[data-action="logout"]'); await wait('!!document.querySelector("#login-form")');
  const expiry = now() + 60_000;
  app.db.prepare('UPDATE users SET contractEnd=? WHERE email=?').run(expiry, 'externa@emailex.es');
  await fill('#email', 'externa@emailex.es'); await fill('#password', 'Demo2026!');
  await click('#login-form button[type="submit"]'); await wait('!!document.querySelector(".workspace")');
  controlledClock = { server: expiry + 1, local: performance.now() };
  await click('[data-action="logout"]'); await wait('!!document.querySelector("#login-form")');
  assert.equal(await evaluate('(async()=> (await fetch("/api/session")).status)()'), 401, 'Cerrar sesión después de caducar el contrato elimina la sesión.');
  await fill('#email', 'admin@uco.es'); await fill('#password', 'Demo2026!');
  await click('#login-form button[type="submit"]'); await wait('document.querySelector(".profile-role")?.textContent === "Administración"');
  // HU25: el aviso explica la suspensión, permanece en el acceso y caduca automáticamente.
  await click('[data-action="logout"]'); await wait('!!document.querySelector("#login-form")');
  const lateStart=parseLocalDateTime('2026-12-11T09:00');
  const lateId=Number(app.db.prepare("INSERT INTO bookings(userId,instrumentId,startsAt,endsAt,status,kind,purpose,createdAt) VALUES(2,4,?,?,'confirmada','experimento','Cancelación tardía para HU25',?)")
    .run(lateStart,lateStart+HOUR,now()).lastInsertRowid);
  await fill('#email','uco@uco.es'); await fill('#password','Demo2026!');
  await click('#login-form button[type="submit"]'); await wait('!!document.querySelector(".workspace")');
  await go('bookings'); await click('[data-action="cancel"][data-id="'+lateId+'"]');
  await wait('document.querySelector("#modal")?.open');
  assert.match(await evaluate('document.querySelector(".dialog-explanation").textContent'),/suspendida durante 24 horas/);
  await click('#operation-form button[type="submit"]'); await wait('!!document.querySelector("#login-form")');
  assert.match(await evaluate('document.querySelector("#access-notice").textContent'),/Cuenta suspendida.*Podrás acceder de nuevo/);
  await capture('11-suspension-cancelacion');
  await fill('#email','uco@uco.es'); await fill('#password','Demo2026!'); await click('#login-form button[type="submit"]');
  await wait('document.querySelector("#login-error").textContent.includes("Cuenta suspendida")');
  const until=Number(app.db.prepare('SELECT untilAt FROM account_suspensions WHERE userId=2').get()!.untilAt);
  controlledClock={server:until,local:performance.now()};
  await click('#login-form button[type="submit"]'); await wait('!!document.querySelector(".workspace")');
  await click('[data-action="logout"]'); await wait('!!document.querySelector("#login-form")');
  await fill('#email','admin@uco.es'); await fill('#password','Demo2026!');
  await click('#login-form button[type="submit"]'); await wait('document.querySelector(".profile-role")?.textContent === "Administración"');
  assert.deepEqual(browserErrors, []);
  console.log('Verificados: acceso, búsqueda, reserva por horas de lunes a viernes, técnico visible, prioridad UCO con aviso al externo, mantenimiento técnico, cancelación, incidencia, reparación, alta, informe, documentación, móvil, permisos y contrato vencido.');
  console.log('Capturas guardadas en ' + folder + '. Base de prueba en memoria; datos de la aplicación intactos.');
  console.log('React: búsqueda sin perder foco, disponibilidad invalidada al editar, contenido HTML mostrado como texto y 45 combinaciones de pantalla/ancho verificadas.');
  console.log('Regresiones: salto con Enter sin cambiar sección, menú activo a 390 px, reloj autónomo, guardado y sincronización por sondeo/foco/visibilidad sin perder borrador ni foco, informes sin peticiones por tick y cambio de cuenta tras vencer el contrato.');
  console.log('Contabilidad: tarifa editable, factura por equipo, PDF descargable y archivo histórico accesible tras cambiar de sección. HU25: aviso previo, suspensión explicada y acceso recuperado tras 24 horas.');
});
