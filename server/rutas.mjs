// Reglas de qué archivos puede entregar el servidor al navegador.
// Están aparte para poder probarlas (pruebas/seguridad-servidor.test.mjs).
import { join } from 'node:path';

// Archivos internos de una landing que nunca se sirven al navegador.
const PRIVATE_NAMES = /^(producto|ficha|chat|revision)\.json$|^resumen-codex\.txt$|\.meta$/i;
const PRIVATE_DIRS = new Set(['privado', 'historial', '_archivo']);

// Cada tramo de la ruta debe ser un nombre corriente: letras, números y . _ - ( ) + @ o espacio.
// Queda fuera todo lo que Windows interpreta de forma especial:
//   ":"  → flujos de NTFS ("producto.json::$DATA", "privado::$INDEX_ALLOCATION")
//   "~"  → nombres cortos 8.3 ("PRODUC~1.JSO" abre producto.json)
//   "\"  → separador de carpetas
//   punto o espacio al final → Windows los ignora ("privado." abre privado)
//   punto al inicio → archivos ocultos (.env.local, .git)
const SEGMENTO = /^[\p{L}\p{N}_][\p{L}\p{N}_ .()+@-]*$/u;
const RESERVADO = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

export function isSafePath(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith('/')) return false;
  const parts = pathname.split('/').filter(Boolean);
  for (const p of parts) {
    if (!SEGMENTO.test(p) || /[. ]$/.test(p) || RESERVADO.test(p)) return false;
    if (PRIVATE_DIRS.has(p.toLowerCase())) return false;
  }
  return !PRIVATE_NAMES.test(parts.at(-1) || '');
}

// Decodifica la ruta de la URL. Devuelve null si viene mal formada.
export function decodePath(pathname) {
  try { return decodeURIComponent(pathname); } catch { return null; }
}

// Devuelve [carpeta base permitida, ruta pedida dentro de ella].
export function resolvePath(root, pathname, defaultLanding) {
  if (pathname === '/panel' || pathname.startsWith('/panel/')) return [join(root, 'panel'), pathname.slice('/panel'.length) || '/'];
  if (pathname.startsWith('/shared/')) return [join(root, 'shared'), pathname.slice('/shared'.length)];
  const landingRoute = pathname.match(/^\/l\/([a-z0-9-]+)(?:\/(.*))?$/);
  if (landingRoute) return [join(root, 'landings', landingRoute[1]), '/' + (landingRoute[2] || '')];
  return [join(root, 'landings', defaultLanding), pathname];
}

// ¿La dirección donde escucha el servidor es solo este computador?
export const esSoloEsteComputador = (host) => ['127.0.0.1', 'localhost', '::1'].includes(String(host).toLowerCase());
