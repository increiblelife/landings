// Servidor EN LÍNEA: solo la API de ventas (checkout, aviso de Mercado Pago, estado de la orden,
// acceso, descargas y visitas). No sirve archivos, ni el panel, ni el constructor.
// Lo usa la aplicación Node.js de Hostinger (api.<dominio>). Uso: npm start
import { createServer } from 'node:http';
import { Readable } from 'node:stream';

// ---------------------------------------------------------------- configuración obligatoria
const env = process.env;
const FALTAN = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'PAYMENTS_MODE', 'MP_ACCESS_TOKEN', 'API_PUBLIC_URL', 'LANDING_ORIGINS'].filter((k) => !String(env[k] || '').trim());
if (FALTAN.length) { console.error(`No arranco: faltan estas variables de entorno: ${FALTAN.join(', ')}`); process.exit(1); }
if (!['live', 'test'].includes(env.PAYMENTS_MODE)) { console.error('No arranco: PAYMENTS_MODE debe ser "live" (cobros reales) o "test" (pruebas en línea).'); process.exit(1); }
if (!/^https:\/\//.test(env.API_PUBLIC_URL)) { console.error('No arranco: API_PUBLIC_URL debe empezar con https://'); process.exit(1); }
const ORIGENES = env.LANDING_ORIGINS.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
if (ORIGENES.some((o) => !/^https:\/\/[a-z0-9.-]+$/i.test(o))) { console.error('No arranco: LANDING_ORIGINS debe ser una lista de direcciones https:// separadas por coma, sin rutas.'); process.exit(1); }
for (const k of ['MP_WEBHOOK_SECRET', 'RESEND_API_KEY', 'EMAIL_FROM', 'SUPPORT_EMAIL']) if (!String(env[k] || '').trim()) console.warn(`Aviso: falta ${k}. ${k === 'MP_WEBHOOK_SECRET' ? 'Los avisos de Mercado Pago se rechazan; el pago se confirma cuando el comprador vuelve a la página.' : 'Los correos no se enviarán bien.'}`);
// En línea nunca se usan los atajos del computador local.
delete env.MP_API_BASE; delete env.QA_TOKEN; delete env.BUILDER_FAKE;

// Las rutas se cargan después de validar: al cargarse crean la conexión a la base.
const { routes } = await import('../api/handlers.mjs');
// Solo lo que una landing necesita. Ni administración, ni pago de demostración, ni modo prueba.
const PUBLICAS = {
  'GET /api/product': { max: 120 }, 'POST /api/visit': { max: 120 }, 'POST /api/checkout': { max: 12 },
  'GET /api/order': { max: 90 }, 'GET /api/access': { max: 40 }, 'GET /api/access/descargar': { max: 40 },
  'POST /api/webhooks/mercadopago': { max: 600, sinOrigen: true }, 'GET /api/heartbeat': { max: 10, sinOrigen: true },
};

// ---------------------------------------------------------------- límite de abuso (por dirección y ruta, por minuto)
const cuentas = new Map();
function excede(ip, ruta, max) {
  const ahora = Date.now(), clave = ip + '|' + ruta;
  const c = cuentas.get(clave);
  if (!c || ahora - c.desde > 60000) { cuentas.set(clave, { desde: ahora, n: 1 }); return false; }
  return ++c.n > max;
}
setInterval(() => { const limite = Date.now() - 120000; for (const [k, c] of cuentas) if (c.desde < limite) cuentas.delete(k); }, 60000).unref();

const json = (res, status, data, extra = {}) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra }); res.end(JSON.stringify(data)); };

createServer(async (req, res) => {
  const inicio = Date.now();
  let estado = 500, ruta = '';
  try {
    const url = new URL(req.url, env.API_PUBLIC_URL);
    ruta = url.pathname;
    const origen = req.headers.origin;
    const permitido = origen && ORIGENES.includes(origen.replace(/\/$/, ''));
    const cors = permitido ? { 'access-control-allow-origin': origen, vary: 'Origin', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' } : {};
    if (req.method === 'OPTIONS') { estado = permitido ? 204 : 403; res.writeHead(estado, cors); return res.end(); }
    if (ruta === '/' || ruta === '/salud') { estado = 200; return json(res, 200, { ok: true, servicio: 'API de ventas', modo: env.PAYMENTS_MODE }); }
    const regla = PUBLICAS[`${req.method} ${ruta}`];
    if (!regla) { estado = 404; return json(res, 404, { error: 'No encontrado' }); }
    // Un navegador que llama desde otro sitio no está permitido. Las descargas y los enlaces directos no traen origen.
    if (origen && !permitido && !regla.sinOrigen) { estado = 403; return json(res, 403, { error: 'Origen no permitido' }); }
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    if (excede(ip, ruta, regla.max)) { estado = 429; return json(res, 429, { error: 'Demasiadas solicitudes. Espera un minuto e inténtalo de nuevo.' }, { ...cors, 'retry-after': '60' }); }

    let body;
    if (req.method === 'POST') {
      const chunks = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; if (size > 64 * 1024) { estado = 413; return json(res, 413, { error: 'Solicitud demasiado grande' }, cors); } chunks.push(chunk); }
      body = Buffer.concat(chunks);
    }
    const r = await routes[`${req.method} ${ruta}`](new Request(url, { method: req.method, headers: req.headers, body }));
    estado = r.status;
    res.writeHead(r.status, { ...Object.fromEntries(r.headers), ...cors, 'x-content-type-options': 'nosniff' });
    return r.body ? Readable.fromWeb(r.body).pipe(res) : res.end();
  } catch (e) {
    console.error('Error sin controlar:', e.message);
    if (!res.headersSent) json(res, 500, { error: 'Error del servidor' });
  } finally {
    // Registro sin datos personales: ni correos, ni claves de acceso, ni parámetros.
    if (ruta && ruta !== '/salud') console.log(`${req.method} ${ruta} ${estado} ${Date.now() - inicio}ms`);
  }
}).listen(Number(env.PORT || 3000), env.HOST || '0.0.0.0', () => console.log(`API de ventas en línea (modo ${env.PAYMENTS_MODE}). Landings permitidas: ${ORIGENES.join(', ')}`));
