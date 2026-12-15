import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import handleRequest from './src/server.mjs';
import { instrumentImages } from './src/instrument-images.mjs';

test('Función desplegada: recursos, sesión HTTPS, CSRF, operaciones y cierre de sesión', async t => {
  const database = join(tmpdir(), 'sg-cict/prototipo.sqlite');
  assert.equal(existsSync(database), false, 'Importar la entrada no inicializa SQLite');
  const server = createServer(handleRequest);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  const origin = base.replace('http:', 'https:');
  let cookie = '', csrf = '';
  const call = (path, body, headers = {}) => fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'X-Forwarded-Proto': 'https',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body === undefined ? {} : { Origin: origin, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  assert.deepEqual(await (await call('/health')).json(), { ok: true, storage:'temporary' });
  assert.equal(existsSync(database), true, 'SQLite se escribe en el directorio temporal');
  assert.equal(existsSync('data'), false, 'El despliegue no escribe en el proyecto');
  assert.equal((await call('/api/state')).status, 401);
  const html = await call('/');
  assert.equal(html.status, 200);
  assert.match(html.headers.get('content-security-policy'), /script-src 'self'/);
  assert.match(await html.text(), /lang="es"/);
  const javascript = await call('/assets/app.js');
  assert.equal(javascript.status, 200);
  assert.match(javascript.headers.get('content-type'), /javascript/);
  assert.ok((await javascript.text()).length > 10_000);
  for (const path of ['/assets/styles.css', '/assets/uco-logo.png', '/favicon.svg', ...Object.values(instrumentImages), '/docs/README.md', '/docs/API.md']) {
    const response = await call(path);
    assert.equal(response.status, 200, path);
    assert.ok((await response.arrayBuffer()).byteLength > 0, path);
  }
  for (const path of ['/src/server.mjs', '/src/schema.sql', '/data/prototipo.sqlite', '/public/app.tsx', '/app.tsx', '/node_modules/esbuild/package.json']) {
    assert.equal((await call(path)).status, 404, path);
  }

  const credentials = { email: 'admin@uco.es', password: 'Demo2026!' };
  assert.equal((await call('/api/login', credentials, { Origin: 'https://otro.example.invalid' })).status, 403);
  assert.equal((await call('/api/login', credentials, { Origin: base })).status, 403);
  const login = await call('/api/login', credentials);
  assert.equal(login.status, 200);
  assert.match(login.headers.get('set-cookie'), /; Secure/);
  assert.match(login.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  cookie = login.headers.get('set-cookie').split(';')[0];
  csrf = (await login.json()).csrf;
  assert.ok(csrf);
  assert.equal((await call('/api/session')).status, 200);
  assert.equal((await call('/api/state')).status, 200);
  assert.equal((await call('/api/notifications/read', {}, { 'X-CSRF-Token': 'incorrecto' })).status, 403);
  assert.equal((await call('/api/notifications/read', {})).status, 200);
  const incident = await call('/api/incidents', { instrumentId: 4, description: 'Prueba de escritura desde la función HTTPS de Vercel' });
  assert.equal(incident.status, 201);
  const id = (await incident.json()).id;
  assert.ok((await (await call('/api/state')).json()).incidents.some(incident => incident.id === id));
  const logout = await call('/api/logout', {});
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0; Secure/);
  assert.equal((await call('/api/state')).status, 401);
});
