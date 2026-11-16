// Servidor local en MODO PRUEBA: igual que "npm run dev", más una puerta para revisar el panel y el
// constructor sin la contraseña de la dueña. Solo funciona en este computador y nunca en modo real.
// Crea una clave nueva cada vez y la guarda en .qa/token (carpeta que no se sube a git).
// Uso: npm run qa   →   abrir http://localhost:<puerto>/panel/?qa=<clave de .qa/token>
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

if (process.env.PAYMENTS_MODE === 'live') { console.error('El modo prueba no se puede usar en modo real.'); process.exit(1); }
if (process.env.HOST && !['127.0.0.1', 'localhost', '::1'].includes(process.env.HOST)) { console.error('El modo prueba solo funciona en este computador (127.0.0.1).'); process.exit(1); }
delete process.env.PERMITIR_RED;
process.env.HOST = '127.0.0.1';
process.env.QA_TOKEN = randomBytes(32).toString('hex');
const dir = new URL('../.qa/', import.meta.url);
await mkdir(dir, { recursive: true });
await writeFile(new URL('token', dir), process.env.QA_TOKEN);
console.log('MODO PRUEBA activo: la clave está en .qa/token');
await import('../server/dev.mjs');
