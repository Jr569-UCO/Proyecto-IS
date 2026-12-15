import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as entry from '../src/server.ts';

test('Vercel: la entrada exporta una función HTTP sin abrir un puerto al importarse', () => {
  assert.equal(typeof entry.default, 'function', 'Vercel necesita una función HTTP como exportación por defecto');
});

test('Vercel: la entrada compilada funciona sin fuentes React ni esbuild, con SQLite temporal y HTTPS', t => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const folder = mkdtempSync(join(tmpdir(), 'sg-cict-deployment-'));
  const deployment = join(folder, 'deployment'), scratch = join(folder, 'scratch');
  t.after(() => {
    chmodSync(deployment, 0o755);
    rmSync(folder, { recursive: true, force: true });
  });
  mkdirSync(join(deployment, 'src'), { recursive: true });
  mkdirSync(scratch);
  execFileSync(process.execPath, [join(root, 'scripts/build.ts')], { cwd: root });
  cpSync(join(root, 'dist'), join(deployment, 'dist'), { recursive: true });
  mkdirSync(join(deployment, 'docs'));
  for (const file of readdirSync(join(root, 'docs')).filter(name => name.endsWith('.md'))) {
    copyFileSync(join(root, 'docs', file), join(deployment, 'docs', file));
  }
  copyFileSync(join(root, 'README.md'), join(deployment, 'README.md'));
  copyFileSync(join(root, 'src/schema.sql'), join(deployment, 'src/schema.sql'));
  copyFileSync(join(root, 'src/libsql-worker.mjs'), join(deployment, 'src/libsql-worker.mjs'));
  // Vercel transforma TypeScript a ESM. Conservamos esa estructura sin instalar
  // dependencias ni copiar public/, assets/ o la base local al entorno simulado.
  for (const file of readdirSync(join(root, 'src')).filter(name => name.endsWith('.ts'))) {
    const javascript = stripTypeScriptTypes(readFileSync(join(root, 'src', file), 'utf8'))
      .replace(/(from\s+['"]\.\/[^'"]+)\.ts(['"])/g, '$1.mjs$2');
    writeFileSync(join(deployment, 'src', file.replace(/\.ts$/, '.mjs')), javascript);
  }
  copyFileSync(new URL('./fixtures/vercel-runtime.mjs', import.meta.url), join(deployment, 'runtime.test.mjs'));
  chmodSync(deployment, 0o555);
  const env = { ...process.env, VERCEL: '1', TMPDIR: scratch };
  delete env.CICT_DB;
  const result = spawnSync(process.execPath, ['--test', 'runtime.test.mjs'], {
    cwd: deployment, env, encoding: 'utf8', timeout: 30_000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
