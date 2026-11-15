// Servidor local: sirve las landings y el panel, y atiende la API.
// Uso: npm run dev  →  http://localhost:4321/ (landing) y http://localhost:4321/panel/
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { routes, authenticateAdmin } from '../api/handlers.mjs';
import { createBuilderHandler } from './builder.mjs';
import { isSafePath, decodePath, resolvePath, esSoloEsteComputador } from './rutas.mjs';
const builder = createBuilderHandler(authenticateAdmin);

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT || 4321);
const DEFAULT_LANDING = process.env.DEFAULT_LANDING || 'metodo-temple';

// Solo este computador: el constructor y la bandeja local no deben quedar abiertos a la red.
// Para abrirlo a propósito (por ejemplo, la API en el hosting) hay que pedirlo con PERMITIR_RED=si.
const HOST = process.env.HOST || '127.0.0.1';
if (!esSoloEsteComputador(HOST) && process.env.PERMITIR_RED !== 'si') {
  console.error(`No arranco: HOST=${HOST} dejaría el servidor abierto a la red. Quita HOST o usa 127.0.0.1.`);
  process.exit(1);
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.gif': 'image/gif', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

// La landing por defecto se sirve en la raíz; el panel en /panel/.
// Bandeja local: correos guardados en .outbox/ cuando no hay RESEND_API_KEY.
async function outbox(pathname, res) {
  const { readdir } = await import('node:fs/promises');
  const dir = join(ROOT, '.outbox');
  const name = decodeURIComponent(pathname.slice('/_correos/'.length));
  if (name && /^[\w.-]+\.html$/.test(name)) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(await readFile(join(dir, name)));
  }
  const files = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith('.html')).sort().reverse();
  const rows = await Promise.all(files.map(async (f) => {
    const head = (await readFile(join(dir, f), 'utf8')).split('\n')[0];
    const [, to = '', subject = ''] = head.match(/Para: (.*?) \| Asunto: (.*?) -->/) || [];
    return `<li><a href="/_correos/${f}">${subject.replace(/</g, '&lt;')}</a><small>${to.replace(/</g, '&lt;')} · ${f.slice(0, 19).replace('T', ' ')}</small></li>`;
  }));
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bandeja local</title>
<style>body{font:15px/1.5 system-ui,sans-serif;background:#eef0f1;color:#15181b;margin:0;padding:24px 16px}main{max-width:720px;margin:0 auto}h1{font-size:22px}ul{list-style:none;padding:0;display:grid;gap:8px}li{background:#fff;padding:12px 16px;display:grid}small{color:#4a535b}a{color:#1d2a3f;font-weight:600}</style>
<main><h1>Bandeja local de correos</h1><p>Correos que se enviarían de verdad al conectar Resend. Los más nuevos arriba.</p><ul>${rows.join('') || '<li>Sin correos todavía.</li>'}</ul></main>`);
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const publicApi = ['/api/visit','/api/product','/api/checkout','/api/order','/api/access','/api/access/descargar','/api/demo/pay'].includes(url.pathname);
  if (publicApi) { res.setHeader('access-control-allow-origin','*'); res.setHeader('access-control-allow-methods','GET, POST, OPTIONS'); res.setHeader('access-control-allow-headers','content-type'); if(req.method === 'OPTIONS') { res.writeHead(204); return res.end(); } }
  const handler = url.pathname.startsWith('/api/admin/builder/') ? builder : routes[`${req.method} ${url.pathname}`];
  try {
    const pathname = decodePath(url.pathname);
    if (pathname === null || /(?:^|\/)privado(?:\/|$)/i.test(pathname.replace(/\\/g, '/'))) { res.writeHead(404); return res.end('No encontrado'); }
    if (handler) {
      const binary = url.pathname === '/api/admin/builder/archivo';
      const body = binary ? Readable.toWeb(req) : ['POST', 'PUT', 'PATCH'].includes(req.method) ? await new Promise((resolve, reject) => { const chunks = []; let size = 0; req.on('data', chunk => { size += chunk.length; if (size > 80 * 1024 * 1024) { reject(new Error('Archivo demasiado grande')); req.destroy(); } else chunks.push(chunk); }); req.on('end', () => resolve(Buffer.concat(chunks))); req.on('error', reject); }) : undefined;
      const r = await handler(new Request(url, { method: req.method, headers: req.headers, body, ...(binary ? {duplex:'half'} : {}) }));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return r.body ? Readable.fromWeb(r.body).pipe(res) : res.end();
    }
    if (url.pathname.startsWith('/_correos')) return await outbox(url.pathname, res);
    if (url.pathname === '/panel/config.js') {
      res.writeHead(200, { 'content-type': 'text/javascript' });
      return res.end(`window.SUPABASE_URL=${JSON.stringify(process.env.SUPABASE_URL)};window.SUPABASE_KEY=${JSON.stringify(process.env.SUPABASE_PUBLISHABLE_KEY)};`);
    }
    if (!isSafePath(pathname)) { res.writeHead(404); return res.end('No encontrado'); }
    const [base, rest] = resolvePath(ROOT, pathname, DEFAULT_LANDING);
    let file = normalize(join(base, rest));
    if (file !== base && !file.startsWith(base + sep)) { res.writeHead(404); return res.end('No encontrado'); }
    if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, 'index.html');
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  } catch (e) {
    res.writeHead(e.code === 'ENOENT' ? 404 : 500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(e.code === 'ENOENT' ? 'No encontrado' : 'Error del servidor');
    if (e.code !== 'ENOENT') console.error(e);
  }
}).listen(PORT, HOST, () => console.log(`Listo en http://localhost:${PORT}/  ·  panel: http://localhost:${PORT}/panel/`));
