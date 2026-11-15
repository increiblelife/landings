// Prueba de seguridad del servidor local (server/dev.mjs).
// Levanta el servidor con claves falsas y lo ataca con rutas tramposas:
// nada interno (secretos, fichas, historial, entregables) debe salir al navegador.
// Uso: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { request } from 'node:http';
import { mkdir, writeFile, rm, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { connect } from 'node:net';
import { networkInterfaces } from 'node:os';
import { isSafePath } from '../server/rutas.mjs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = 4390 + Math.floor(Math.random() * 500);
const SLUG = 'zz-prueba-seguridad';
const DIR = join(ROOT, 'landings', SLUG);
const MARCA = 'MARCA-SECRETA-NO-DEBE-SALIR';
let server;
let salida = '';

// Petición cruda: no normaliza la ruta, así los ".." y "\" llegan tal cual al servidor.
function pedir(path) {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: PORT, path, method: 'GET' }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end();
  });
}

// Nombre corto de Windows (8.3) de un archivo, por ejemplo PRODUC~1.JSO. Vacío si no existe.
function nombreCorto(dir, nombre) {
  if (process.platform !== 'win32') return '';
  try {
    const out = execFileSync('cmd', ['/c', 'dir', '/x', dir], { encoding: 'latin1' });
    const linea = out.split(/\r?\n/).find((l) => l.trimEnd().toLowerCase().endsWith(' ' + nombre.toLowerCase()));
    return linea?.match(/(\S+~\d\S*)\s+\S+$/)?.[1] || '';
  } catch { return ''; }
}

before(async () => {
  // Landing de mentira con un archivo de cada tipo interno.
  await mkdir(join(DIR, 'privado'), { recursive: true });
  await mkdir(join(DIR, 'historial'), { recursive: true });
  await writeFile(join(DIR, 'index.html'), '<!doctype html><title>ok</title>pagina publica');
  for (const f of ['producto.json', 'ficha.json', 'chat.json', 'revision.json', 'resumen-codex.txt', '.ultimo-cambio.txt', 'privado/guia.zip', 'historial/v1.json', 'historial/v1.json.meta'])
    await writeFile(join(DIR, f), MARCA);

  server = spawn(process.execPath, ['server/dev.mjs'], {
    cwd: ROOT,
    // Claves falsas: la prueba nunca carga .env.local.
    env: { ...process.env, PORT: String(PORT), HOST: '', SUPABASE_URL: 'http://127.0.0.1:9', SUPABASE_SECRET_KEY: 'clave-falsa', SUPABASE_PUBLISHABLE_KEY: 'publica-falsa' },
  });
  server.stdout.on('data', (d) => (salida += d));
  server.stderr.on('data', (d) => (salida += d));
  for (let i = 0; i < 100; i++) {
    if (salida.includes('Listo en')) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('El servidor no arrancó:\n' + salida);
});

after(async () => {
  server?.kill();
  await rm(DIR, { recursive: true, force: true });
});

test('las páginas normales siguen funcionando', async () => {
  const landing = await pedir(`/l/${SLUG}/`);
  assert.equal(landing.status, 200);
  assert.match(landing.body, /pagina publica/);
  assert.equal((await pedir('/panel/')).status, 200);
  assert.equal((await pedir('/')).status, 200);
});

test('el servidor escucha solo en este computador', async (t) => {
  // Direcciones de este computador en la red local (wifi, cable): ahí el servidor NO debe responder.
  const ips = Object.values(networkInterfaces()).flat().filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address);
  if (!ips.length) return t.skip('sin red local para probar');
  for (const ip of ips) {
    const abierto = await new Promise((resolve) => {
      const s = connect({ host: ip, port: PORT, timeout: 1500 }, () => { s.destroy(); resolve(true); });
      s.on('error', () => resolve(false));
      s.on('timeout', () => { s.destroy(); resolve(false); });
    });
    assert.equal(abierto, false, `el servidor responde en ${ip}: está abierto a la red local`);
  }
});

test('se niega a arrancar abierto a la red local', async () => {
  const r = await new Promise((resolve) => {
    const p = spawn(process.execPath, ['server/dev.mjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(PORT + 1), HOST: '0.0.0.0', PERMITIR_RED: '', SUPABASE_URL: 'http://127.0.0.1:9', SUPABASE_SECRET_KEY: 'clave-falsa', SUPABASE_PUBLISHABLE_KEY: 'publica-falsa' },
    });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    const t = setTimeout(() => { p.kill(); resolve({ code: 'sigue-vivo', out }); }, 4000);
    p.on('exit', (code) => { clearTimeout(t); resolve({ code, out }); });
  });
  assert.notEqual(r.code, 'sigue-vivo', 'arrancó con HOST=0.0.0.0');
  assert.notEqual(r.code, 0);
  assert.doesNotMatch(r.out, /Listo en/);
});

test('ninguna ruta tramposa entrega archivos internos', async () => {
  const L = `/l/${SLUG}`;
  const ataques = [
    // Salir de la carpeta hacia el archivo de secretos
    '/.env.local', '/..%5c..%5c.env.local', '/..%2f..%2f.env.local', '/%2e%2e/%2e%2e/.env.local', '/../../.env.local',
    '/panel/..%5c.env.local', '/panel/../.env.local', '/panel/%2e%2e%5c.env.local', '/shared/..%5c.env.local',
    `${L}/..%5c..%5c.env.local`, `${L}/../../.env.local`, '/l/..%5c..%5c.env.local',
    '/.env.local::$DATA', '/..%5c..%5c.env.local::$DATA', '/%2eenv.local', '/.ENV.LOCAL', '/.env.local.', '/.env.local%20',
    '/..%5c..%5cconfig%5cia.local.json', '/../../config/ia.local.json', '/panel/..%5cconfig%5cia.local.json',
    '/..%5c..%5cpackage.json', '/panel/..%5cpackage.json', '/panel/..%5capi%5chandlers.mjs', '/..%5c..%5c.outbox%5c', '/.git/config', '/..%5c..%5c.git%5cconfig',
    // Archivos internos de la landing
    `${L}/producto.json`, `${L}/PRODUCTO.JSON`, `${L}/producto.json.`, `${L}/producto.json%20`, `${L}/producto.json::$DATA`, `${L}/producto.json:$DATA`,
    `${L}/producto%2ejson`, `${L}/./producto.json`, `${L}//producto.json`, `${L}/x/../producto.json`, `${L}/x%5c..%5cproducto.json`,
    `${L}/ficha.json`, `${L}/chat.json`, `${L}/revision.json`, `${L}/resumen-codex.txt`, `${L}/.ultimo-cambio.txt`,
    // Entregables y versiones
    `${L}/privado/guia.zip`, `${L}/PRIVADO/guia.zip`, `${L}/privado./guia.zip`, `${L}/privado%20/guia.zip`, `${L}/privado%5cguia.zip`,
    `${L}/privado::$INDEX_ALLOCATION/guia.zip`, `${L}/privado:$I30:$INDEX_ALLOCATION/guia.zip`, `${L}/privad%6f/guia.zip`, `${L}/x/../privado/guia.zip`,
    `${L}/historial/v1.json`, `${L}/historial/v1.json.meta`, `${L}/HISTORIAL/v1.json`, `${L}/historial./v1.json`, `${L}/historial::$INDEX_ALLOCATION/v1.json`,
    // Nombres reservados y rutas mal formadas
    `${L}/nul`, `${L}/con`, `${L}/%`, `${L}/%E0%A4%A`, `${L}/%00`, `${L}/producto.json%00.html`,
  ];
  // Nombres cortos de Windows (8.3), si el disco los genera.
  for (const [dir, nombre, resto] of [[DIR, 'producto.json', ''], [DIR, 'historial', '/v1.json'], [DIR, 'resumen-codex.txt', ''], [DIR, 'revision.json', '']]) {
    const corto = nombreCorto(dir, nombre);
    if (corto) ataques.push(`${L}/${corto}${resto}`, `${L}/${corto.toLowerCase()}${resto}`);
  }
  const cortoLanding = nombreCorto(join(ROOT, 'landings'), SLUG);
  if (cortoLanding) ataques.push(`/l/${cortoLanding}/producto.json`, `/l/${cortoLanding.toLowerCase()}/privado/guia.zip`);

  const fallas = [];
  for (const ruta of ataques) {
    const r = await pedir(ruta);
    const filtra = r.body.includes(MARCA) || /SUPABASE_SECRET_KEY|SUPABASE_DB_PASSWORD|"apiKey"|"dependencies"|\[core\]/.test(r.body);
    if (r.status === 200 || r.status >= 500 || filtra) fallas.push(`${ruta} → ${r.status}${filtra ? ' (FILTRA CONTENIDO)' : ''}`);
  }
  assert.deepEqual(fallas, [], `Rutas que no quedaron bloqueadas:\n${fallas.join('\n')}`);
});

test('todos los archivos públicos de las landings y del panel se pueden servir', async () => {
  // Las reglas estrictas de nombres no deben bloquear ninguna página, imagen o video real.
  const bloqueados = [];
  const interno = (rel) => /(^|\/)(privado|historial|_archivo)\//.test(rel) || /(^|\/)((producto|ficha|chat|revision)\.json|resumen-codex\.txt|\.[^/]*|[^/]*\.meta)$/.test(rel);
  for (const [carpeta, prefijo] of [['landings', '/l/'], ['panel', '/panel/']]) {
    const lista = await readdir(join(ROOT, carpeta), { recursive: true, withFileTypes: true });
    for (const d of lista) {
      if (!d.isFile()) continue;
      const rel = join(d.parentPath, d.name).slice(join(ROOT, carpeta).length + 1).replaceAll('\\', '/');
      if (interno(rel) || rel.startsWith('_archivo/') || rel.startsWith(SLUG)) continue;
      if (!isSafePath(prefijo + rel)) bloqueados.push(prefijo + rel);
    }
  }
  assert.deepEqual(bloqueados, [], `Archivos públicos que el servidor rechazaría:\n${bloqueados.join('\n')}`);
});

test('las landings reales no exponen su ficha ni sus entregables', async () => {
  const carpetas = (await readdir(join(ROOT, 'landings'), { withFileTypes: true })).filter((d) => d.isDirectory() && /^[a-z0-9-]+$/.test(d.name));
  for (const { name } of carpetas) {
    for (const f of ['producto.json', 'ficha.json', 'chat.json']) {
      if (!existsSync(join(ROOT, 'landings', name, f))) continue;
      const r = await pedir(`/l/${name}/${f}`);
      assert.equal(r.status, 404, `/l/${name}/${f} respondió ${r.status}`);
    }
  }
});
